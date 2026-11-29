import { AST_NODE_TYPES } from '@typescript-eslint/utils';
// Test runner calls are recognised by the identifier at the root of the callee chain,
// so `it`, `test.describe.only` and `test.info().setTimeout` all resolve to a runner root.
const testRoots = new Set(['describe', 'it', 'suite', 'test']);
// Runtime skips also run on the conventional test context names of node:test, Vitest and Playwright.
const skipRoots = new Set([...testRoots, 'context', 'ctx', 't', 'testInfo']);
const hookNames = new Set(['afterAll', 'afterEach', 'beforeAll', 'beforeEach']);
const timerModules = new Set(['node:timers/promises', 'timers/promises']);
/** Every file a runner loads: Vitest and node:test suites, shared test utilities and Playwright specs. */
export const testPolicyFiles = ['**/*.test.{js,mjs,ts,tsx}', '**/*.test-utils.{js,ts,tsx}', 'tests/**'];
/**
 * Vitest (5 s) and Playwright (30 s) have default per-test timeouts that a test can inflate.
 * node:test has none, so a per-test `timeout` there adds a bound and stays allowed.
 */
export const timeoutPolicyFiles = ['src/**/*.test.{ts,tsx}', 'src/**/*.test-utils.{ts,tsx}', 'tests/**'];
function rootName(node) {
    let current = node;
    while (current.type === AST_NODE_TYPES.MemberExpression || current.type === AST_NODE_TYPES.CallExpression) {
        current = current.type === AST_NODE_TYPES.CallExpression ? current.callee : current.object;
    }
    return current.type === AST_NODE_TYPES.Identifier ? current.name : undefined;
}
function propertyName(node) {
    return node.type === AST_NODE_TYPES.MemberExpression && node.property.type === AST_NODE_TYPES.Identifier
        ? node.property.name
        : undefined;
}
/** Plain-named properties of the object literals passed to a call, such as `{ retry: 2 }`.
 */
function options(call) {
    return call.arguments.flatMap((argument) => argument.type === AST_NODE_TYPES.ObjectExpression
        ? argument.properties.flatMap((node) => node.type === AST_NODE_TYPES.Property && !node.computed && node.key.type === AST_NODE_TYPES.Identifier
            ? [{ name: node.key.name, value: node.value, node }]
            : [])
        : []);
}
function hasOption(call, name) {
    return options(call).some((option) => option.name === name);
}
/** A non-blank string literal or a template literal with an expression or non-blank text.
 */
function isReason(node) {
    if (node?.type === AST_NODE_TYPES.TemplateLiteral) {
        return node.expressions.length > 0 || node.quasis.some(({ value }) => (value.cooked ?? '').trim() !== '');
    }
    return node?.type === AST_NODE_TYPES.Literal && typeof node.value === 'string' && node.value.trim() !== '';
}
function isFunction(node) {
    return node.type === AST_NODE_TYPES.ArrowFunctionExpression || node.type === AST_NODE_TYPES.FunctionExpression;
}
function literal(node) {
    return node.type === AST_NODE_TYPES.Literal ? node.value : undefined;
}
/** Test options that focus, skip or retry, keyed by property name. */
const optionMessages = new Map([
    ['only', (value) => literal(value) === true && 'focus'],
    ['skip', (value) => literal(value) === true && 'skip'],
    ['retry', (value) => literal(value) !== 0 && 'retry'],
    ['retries', (value) => literal(value) !== 0 && 'retry'],
]);
/**
 * Rejects test code whose result depends on wall-clock time or hides a failure:
 * fixed real sleeps, retries, committed focus and skips without a reason.
 */
export const deterministicTests = {
    meta: {
        type: 'problem',
        docs: { description: 'Keep tests deterministic and every failure visible' },
        messages: {
            sleep: 'Do not sleep for a fixed real time. Wait for an observable condition or use fake timers.',
            waitForTimeout: 'Do not use waitForTimeout. Wait with a locator, web-first assertion or expect.poll.',
            retry: 'Do not retry a test; a retry hides a flake. Fix the cause of the intermittent failure.',
            focus: 'Remove the focus modifier; it silently skips every other test.',
            skip: 'Give a skip a condition and a reason, such as test.skip(isWindows, "reason"), or remove the test.',
        },
        schema: [],
    },
    create(context) {
        const report = (node, messageId) => {
            context.report({ node, messageId });
        };
        return {
            ImportDeclaration(node) {
                const sleep = node.specifiers.find((specifier) => specifier.type === AST_NODE_TYPES.ImportSpecifier &&
                    specifier.imported.type === AST_NODE_TYPES.Identifier &&
                    specifier.imported.name === 'setTimeout');
                if (sleep && timerModules.has(node.source.value)) {
                    report(sleep, 'sleep');
                }
            },
            // Awaiting the promise directly means real time must pass; fake timers would deadlock here.
            'AwaitExpression > NewExpression[callee.name="Promise"] CallExpression[callee.name="setTimeout"][arguments.1.value>0]': (node) => {
                report(node, 'sleep');
            },
            'CallExpression[callee.property.name="waitForTimeout"]': (node) => {
                report(node, 'waitForTimeout');
            },
            'MemberExpression[property.name="only"]'(node) {
                if (testRoots.has(rootName(node) ?? '')) {
                    report(node.property, 'focus');
                }
            },
            'MemberExpression[property.name=/^(skip|fixme)$/]'(node) {
                if (!skipRoots.has(rootName(node) ?? '')) {
                    return;
                }
                const { parent } = node;
                if (!(parent.type === AST_NODE_TYPES.CallExpression &&
                    parent.callee === node &&
                    isReason(parent.arguments.at(-1)))) {
                    report(node.property, 'skip');
                }
            },
            CallExpression(node) {
                if (!testRoots.has(rootName(node.callee) ?? '')) {
                    return;
                }
                for (const option of options(node)) {
                    const messageId = optionMessages.get(option.name)?.(option.value);
                    if (messageId) {
                        report(option.node, messageId);
                    }
                }
            },
        };
    },
};
/**
 * Playwright's `test.setTimeout`, `test.slow` and `testInfo.setTimeout`, and Vitest's `vi.setConfig`.
 */
function changesTestTimeout(call, method, root) {
    if (method === 'setTimeout' || method === 'slow') {
        return root === 'test' || root === 'testInfo';
    }
    return root === 'vi' && method === 'setConfig' && (hasOption(call, 'testTimeout') || hasOption(call, 'hookTimeout'));
}
/**
 * Vitest accepts a timeout after the body or as an option. A Playwright step timeout stays bounded by its test.
 */
function passesTimeout(call, method) {
    if (method === 'step') {
        return false;
    }
    const body = call.arguments.findIndex(isFunction);
    return (body !== -1 && body < call.arguments.length - 1) || hasOption(call, 'timeout');
}
function inflatesTimeout(call) {
    const method = propertyName(call.callee);
    const root = rootName(call.callee);
    const runnerCall = testRoots.has(root ?? '') || hookNames.has(root ?? '');
    return changesTestTimeout(call, method, root) || (runnerCall && passesTimeout(call, method));
}
/**
 * Rejects per-test and per-hook timeout inflation in Vitest and Playwright files.
 * Runner-level timeouts and bounded waits on actions, assertions or polls stay available.
 */
export const noTestTimeout = {
    meta: {
        type: 'problem',
        docs: { description: 'Keep test timeouts at the runner level' },
        messages: {
            timeout: 'Do not raise one test or hook timeout. Wait for an observable condition, or change the runner timeout in its config with a reason.',
        },
        schema: [],
    },
    create(context) {
        return {
            CallExpression(node) {
                if (inflatesTimeout(node)) {
                    context.report({ node, messageId: 'timeout' });
                }
            },
        };
    },
};
