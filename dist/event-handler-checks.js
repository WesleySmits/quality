import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import { unwrap } from "./class-file.js";
import { staticPropertyName } from "./component-nuance-apis.js";
const simpleUnaryOperators = new Set(['!', '+', '-', '~', 'typeof']);
const simpleLeafTypes = new Set([
    AST_NODE_TYPES.Identifier,
    AST_NODE_TYPES.ThisExpression,
    AST_NODE_TYPES.Literal,
]);
const handlerNamePattern = /^handle(?:$|[A-Z0-9_])/;
/** Matches `handle`, `handleClick`, `#handleKeyDown`, `handle_event`, while rejecting nouns like `handler`. */
export function isHandlerName(name) {
    return handlerNamePattern.test(name);
}
export function unwrapExpression(node) {
    let current = unwrap(node);
    while (current?.type === AST_NODE_TYPES.ChainExpression ||
        current?.type === AST_NODE_TYPES.TSInstantiationExpression) {
        current = unwrap(current.expression);
    }
    return current?.type === AST_NODE_TYPES.SpreadElement ? null : current;
}
export function isNonCallableLiteral(node) {
    return (node.type === AST_NODE_TYPES.Literal || node.type === AST_NODE_TYPES.TemplateLiteral || isNullableListener(node));
}
export function validateListener(node, options) {
    if (node.type === AST_NODE_TYPES.ConditionalExpression) {
        return validateConditionalListener(node, options);
    }
    if (options.allowDomObject && node.type === AST_NODE_TYPES.ThisExpression) {
        return undefined;
    }
    if (options.allowDomObject && node.type === AST_NODE_TYPES.ObjectExpression) {
        return validateDomObjectListener(node, options);
    }
    if (node.type === AST_NODE_TYPES.ArrowFunctionExpression || node.type === AST_NODE_TYPES.FunctionExpression) {
        return validateFunctionListener(node, options.allowWrapper);
    }
    if (node.type === AST_NODE_TYPES.CallExpression) {
        return validateCallListener(node, options.allowWrapper);
    }
    return isHandlerCallee(node) ? undefined : 'invalidName';
}
function isNullableListener(node) {
    return ((node.type === AST_NODE_TYPES.Literal && node.value === null) ||
        (node.type === AST_NODE_TYPES.Identifier && node.name === 'undefined'));
}
function isHandlerCallee(node) {
    if (node?.type === AST_NODE_TYPES.Identifier) {
        return isHandlerName(node.name);
    }
    if (node?.type !== AST_NODE_TYPES.MemberExpression) {
        return false;
    }
    const name = !node.computed && node.property.type === AST_NODE_TYPES.PrivateIdentifier
        ? node.property.name
        : staticPropertyName(node);
    return name !== undefined && isHandlerName(name);
}
function bindTarget(node) {
    const callee = unwrapExpression(node.callee);
    if (callee?.type !== AST_NODE_TYPES.MemberExpression || staticPropertyName(callee) !== 'bind') {
        return null;
    }
    return unwrapExpression(callee.object);
}
function rootObject(node) {
    let current = node;
    while (current.type === AST_NODE_TYPES.MemberExpression) {
        current = unwrapExpression(current.object) ?? current.object;
    }
    return current;
}
function isSimpleArgument(node) {
    const value = unwrapExpression(node.type === AST_NODE_TYPES.SpreadElement ? node.argument : node);
    if (!value) {
        return false;
    }
    if (simpleLeafTypes.has(value.type)) {
        return true;
    }
    if (value.type === AST_NODE_TYPES.TemplateLiteral) {
        return value.expressions.every(isSimpleArgument);
    }
    if (value.type === AST_NODE_TYPES.MemberExpression) {
        return isSimpleArgument(value.object) && (!value.computed || isSimpleArgument(value.property));
    }
    return (value.type === AST_NODE_TYPES.UnaryExpression &&
        simpleUnaryOperators.has(value.operator) &&
        isSimpleArgument(value.argument));
}
function singleDelegatedExpression(fn) {
    if (fn.body.type !== AST_NODE_TYPES.BlockStatement) {
        return fn.body;
    }
    if (fn.body.body.length !== 1) {
        return null;
    }
    const [statement] = fn.body.body;
    if (statement?.type === AST_NODE_TYPES.ExpressionStatement) {
        return statement.expression;
    }
    return statement?.type === AST_NODE_TYPES.ReturnStatement ? statement.argument : null;
}
function unwrapDelegatedCall(node) {
    let target = unwrapExpression(node);
    if (target?.type === AST_NODE_TYPES.UnaryExpression && target.operator === 'void') {
        target = unwrapExpression(target.argument);
    }
    if (target?.type === AST_NODE_TYPES.AwaitExpression) {
        target = unwrapExpression(target.argument);
    }
    return target?.type === AST_NODE_TYPES.CallExpression ? target : null;
}
function isDelegationWrapper(fn) {
    if (fn.generator) {
        return false;
    }
    const call = unwrapDelegatedCall(singleDelegatedExpression(fn));
    const callee = call ? unwrapExpression(call.callee) : null;
    if (!call || !callee || !isHandlerCallee(callee)) {
        return false;
    }
    if (fn.type === AST_NODE_TYPES.FunctionExpression && rootObject(callee).type === AST_NODE_TYPES.ThisExpression) {
        return false;
    }
    return call.arguments.every(isSimpleArgument);
}
function validateDomObjectListener(node, options) {
    if (!options.allowWrapper) {
        return 'inlineRemoval';
    }
    const prop = node.properties.find((entry) => entry.type === AST_NODE_TYPES.Property &&
        entry.kind === 'init' &&
        !entry.computed &&
        entry.key.type === AST_NODE_TYPES.Identifier &&
        entry.key.name === 'handleEvent');
    const handleEvent = prop ? unwrapExpression(prop.value) : null;
    return handleEvent ? validateListener(handleEvent, { ...options, allowDomObject: false }) : 'invalidName';
}
function validateConditionalListener(node, options) {
    for (const rawBranch of [node.consequent, node.alternate]) {
        const branch = unwrapExpression(rawBranch);
        if (!branch) {
            return 'invalidName';
        }
        const problem = isNullableListener(branch) ? undefined : validateListener(branch, options);
        if (problem) {
            return problem;
        }
    }
    return undefined;
}
function validateFunctionListener(node, allowWrapper) {
    if (!allowWrapper) {
        return 'inlineRemoval';
    }
    return isDelegationWrapper(node) ? undefined : 'inlineLogic';
}
function validateCallListener(node, allowWrapper) {
    const target = bindTarget(node);
    if (!target) {
        return 'invalidName';
    }
    if (!allowWrapper) {
        return 'inlineRemoval';
    }
    return isHandlerCallee(target) ? undefined : 'invalidName';
}
