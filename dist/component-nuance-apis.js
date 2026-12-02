import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import path from 'node:path';
const hookFilePattern = /^use[A-Z0-9].*\.[cm]?[jt]sx?$/;
const timerGlobals = new Set(['setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback']);
const globalHosts = new Set(['window', 'globalThis', 'self']);
const isHookFile = (filename) => hookFilePattern.test(path.basename(filename));
export function isRuleNode(node) {
    return typeof node === 'object' && node !== null && 'type' in node;
}
function staticStringValue(node) {
    if (!isRuleNode(node)) {
        return undefined;
    }
    if (node.type === 'Literal' && typeof node.value === 'string') {
        return node.value;
    }
    if (node.type === 'TemplateLiteral' && node.expressions.length === 0) {
        return node.quasis[0]?.value.cooked ?? undefined;
    }
    return undefined;
}
export function staticPropertyName(node) {
    if (!node.computed && node.property.type === AST_NODE_TYPES.Identifier) {
        return node.property.name;
    }
    return node.computed ? staticStringValue(node.property) : undefined;
}
export function staticEstreeKey(property) {
    if (!property.computed && isRuleNode(property.key) && property.key.type === 'Identifier') {
        return property.key.name;
    }
    return staticStringValue(property.key);
}
export function findVariable(scope, name) {
    let current = scope;
    while (current !== null) {
        const found = current.set.get(name);
        if (found) {
            return found;
        }
        current = current.upper;
    }
    return null;
}
export const isLocalDeclaration = (variable) => variable !== null && variable.defs.length > 0;
export function scopeOf(sourceCode, node) {
    return isRuleNode(node) ? sourceCode.getScope(node) : null;
}
function imperativeTimerName(callee, scope) {
    if (callee.type === AST_NODE_TYPES.Identifier && timerGlobals.has(callee.name)) {
        return isLocalDeclaration(findVariable(scope, callee.name)) ? undefined : callee.name;
    }
    if (callee.type === AST_NODE_TYPES.MemberExpression &&
        callee.object.type === AST_NODE_TYPES.Identifier &&
        globalHosts.has(callee.object.name) &&
        !isLocalDeclaration(findVariable(scope, callee.object.name))) {
        const property = staticPropertyName(callee);
        return property !== undefined && timerGlobals.has(property) ? property : undefined;
    }
    return undefined;
}
/**
 * Imperative browser timers inside presentation components frequently leak or encode fragile
 * timing assumptions. Use CSS transitions, event handlers or `useTimeout` from `@wesley/quality/react`.
 */
export const noComponentImperativeTimer = {
    meta: {
        type: 'suggestion',
        docs: { description: 'Disallow imperative browser timers inside UI component files' },
        messages: {
            timer: 'Avoid imperative {{name}} in UI components. Prefer CSS transitions or event handlers, or use useTimeout from @wesley/quality/react.',
        },
        schema: [],
    },
    create(context) {
        if (isHookFile(context.filename)) {
            return {};
        }
        return {
            CallExpression(node) {
                const scope = scopeOf(context.sourceCode, node);
                const name = scope === null ? undefined : imperativeTimerName(node.callee, scope);
                if (name !== undefined) {
                    context.report({ node, messageId: 'timer', data: { name } });
                }
            },
        };
    },
};
