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
/** Limit argument counts without assuming that code units are encoded bytes. */
export const preferTextDecoder = {
    meta: {
        type: 'suggestion',
        docs: { description: 'Prefer TextDecoder over spreading bytes into String.fromCharCode' },
        messages: {
            spreadDecode: 'Large spreads can exceed the argument limit. Use TextDecoder only for bytes with a known encoding. For raw code units, loop over the units and append String.fromCharCode(unit).',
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
                    !node.arguments.some((argument) => argument.type === AST_NODE_TYPES.SpreadElement &&
                        (argument.argument.type !== AST_NODE_TYPES.ArrayExpression ||
                            argument.argument.elements.some((element) => element?.type === AST_NODE_TYPES.SpreadElement))) ||
                    isLocalDeclaration(findVariable(scopeOf(context.sourceCode, node), 'String'))) {
                    return;
                }
                if (!feedsBtoa(parent)) {
                    context.report({ node, messageId: 'spreadDecode' });
                }
            },
        };
    },
};
function feedsBtoa(parent) {
    if (parent.type !== AST_NODE_TYPES.CallExpression) {
        return false;
    }
    const { callee } = parent;
    if (callee.type === AST_NODE_TYPES.Identifier) {
        return callee.name === 'btoa';
    }
    return (callee.type === AST_NODE_TYPES.MemberExpression &&
        callee.object.type === AST_NODE_TYPES.Identifier &&
        ['window', 'globalThis'].includes(callee.object.name) &&
        staticPropertyName(callee) === 'btoa');
}
