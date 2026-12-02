import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import { findVariable, isLocalDeclaration, scopeOf, staticPropertyName } from "./component-nuance-apis.js";
const copyMethods = new Map([
    ['sort', 'toSorted'],
    ['reverse', 'toReversed'],
]);
/** `[...items]`, `items.slice()` or `items.slice(0)`: a shallow copy made only to be mutated next. */
function isShallowCopy(node) {
    if (node.type === AST_NODE_TYPES.ArrayExpression) {
        return node.elements.length === 1 && node.elements[0]?.type === AST_NODE_TYPES.SpreadElement;
    }
    if (node.type !== AST_NODE_TYPES.CallExpression || node.callee.type !== AST_NODE_TYPES.MemberExpression) {
        return false;
    }
    const [start, ...rest] = node.arguments;
    return (staticPropertyName(node.callee) === 'slice' &&
        rest.length === 0 &&
        (start === undefined || (start.type === AST_NODE_TYPES.Literal && start.value === 0)));
}
/** Copy-then-mutate sorting and reversing, which ES2023's change-array-by-copy methods replace. */
export const preferArrayCopyMethods = {
    meta: {
        type: 'suggestion',
        docs: { description: 'Prefer toSorted() and toReversed() over sorting or reversing a fresh copy' },
        messages: {
            copyMethod: 'Use .{{replacement}}() instead of copying the array to {{method}} it. For a Set or other iterable, use Array.from(items).{{method}}().',
        },
        schema: [],
    },
    create(context) {
        return {
            CallExpression(node) {
                const { callee } = node;
                if (callee.type !== AST_NODE_TYPES.MemberExpression || !isShallowCopy(callee.object)) {
                    return;
                }
                const method = staticPropertyName(callee);
                const replacement = method === undefined ? undefined : copyMethods.get(method);
                if (method !== undefined && replacement !== undefined) {
                    context.report({ node, messageId: 'copyMethod', data: { method, replacement } });
                }
            },
        };
    },
};
/**
 * Spreading bytes into `String.fromCharCode` overflows the call stack on large inputs and decodes each
 * byte as Latin-1. `btoa(String.fromCharCode(...bytes))` is a binary string, not text, so it is exempt.
 */
export const preferTextDecoder = {
    meta: {
        type: 'suggestion',
        docs: { description: 'Prefer TextDecoder over spreading bytes into String.fromCharCode' },
        messages: {
            spreadDecode: 'Decode with new TextDecoder().decode(bytes), or new TextDecoder("utf-16le").decode(units) for UTF-16 code units. Spreading into String.fromCharCode overflows the call stack on large inputs.',
        },
        schema: [],
    },
    create(context) {
        return {
            CallExpression(node) {
                const { callee, parent } = node;
                if (callee.type !== AST_NODE_TYPES.MemberExpression ||
                    callee.object.type !== AST_NODE_TYPES.Identifier ||
                    callee.object.name !== 'String' ||
                    staticPropertyName(callee) !== 'fromCharCode' ||
                    !node.arguments.some((argument) => argument.type === AST_NODE_TYPES.SpreadElement) ||
                    isLocalDeclaration(findVariable(scopeOf(context.sourceCode, node), 'String'))) {
                    return;
                }
                const feedsBtoa = parent.type === AST_NODE_TYPES.CallExpression &&
                    parent.callee.type === AST_NODE_TYPES.Identifier &&
                    parent.callee.name === 'btoa';
                if (!feedsBtoa) {
                    context.report({ node, messageId: 'spreadDecode' });
                }
            },
        };
    },
};
