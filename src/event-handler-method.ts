import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import type { Scope } from 'eslint';

import { findVariable, isLocalDeclaration, scopeOf, staticPropertyName } from './component-nuance-apis.ts';
import {
  isHandlerName,
  isNonCallableLiteral,
  type ListenerProblem,
  unwrapExpression,
  validateListener,
} from './event-handler-checks.ts';
import type { TypedRule } from './rule.types.ts';

export { isHandlerName };

const registrationMethods = new Set([
  'addEventListener',
  'on',
  'once',
  'addListener',
  'prependListener',
  'prependOnceListener',
]);

const removalMethods = new Set(['removeEventListener', 'off', 'removeListener']);
const domListenerMethods = new Set(['addEventListener', 'removeEventListener']);
const nodeEventsModule = /^(?:node:)?events$/u;
const drizzleModule = /^drizzle-orm(?:\/|$)/u;

/**
 * Event listener registrations and removals must reference a dedicated `handle*` / `#handle*`
 * function or method rather than embedding inline business logic. A single-call delegation
 * wrapper is allowed on registrations so class methods satisfy `@typescript-eslint/unbound-method`.
 */
export const eventHandlerMethod: TypedRule<ListenerProblem> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Require event listeners to reference or delegate to a handle* / #handle* handler' },
    messages: {
      inlineLogic:
        'Extract this {{method}} listener into a handle* or #handle* method/function, or delegate to one in a single-call wrapper.',
      inlineRemoval: 'Pass the same handle* or #handle* reference to {{method}}, not a new inline or bound function.',
      invalidName:
        'Name the {{method}} listener with a handle* or #handle* prefix (for example, handleClick or this.#handleKeyDown).',
    },
    schema: [],
  },
  create(context) {
    return {
      CallExpression(node) {
        const callee = unwrapExpression(node.callee);
        if (callee?.type !== AST_NODE_TYPES.MemberExpression) {
          return;
        }

        const method = listenerMethodName(callee);
        if (!method || isOtherApi(callee.object, scopeOf(context.sourceCode, node))) {
          return;
        }

        const listenerArg = node.arguments[1];
        if (!listenerArg || listenerArg.type === AST_NODE_TYPES.SpreadElement) {
          return;
        }

        const listener = unwrapExpression(listenerArg);
        if (!listener || isNonCallableLiteral(listener)) {
          return;
        }

        const allowWrapper = !removalMethods.has(method);
        const allowDomObject = domListenerMethods.has(method);
        const problem = validateListener(listener, { allowWrapper, allowDomObject });
        if (problem) {
          context.report({ node: listenerArg, messageId: problem, data: { method } });
        }
      },
    };
  },
};

function listenerMethodName(callee: TSESTree.MemberExpression): string | undefined {
  const name = staticPropertyName(callee);
  if (name === undefined) {
    return undefined;
  }

  return registrationMethods.has(name) || removalMethods.has(name) ? name : undefined;
}

/** `node:events` helpers take an emitter first, and Drizzle's `index().on(a, b)` lists table columns. */
function isOtherApi(object: TSESTree.Expression, scope: Scope.Scope | null): boolean {
  const receiver = unwrapExpression(object);

  if (receiver?.type !== AST_NODE_TYPES.CallExpression) {
    return isImportedFrom(object, nodeEventsModule, scope);
  }

  const { callee } = receiver;

  return isImportedFrom(callee.type === AST_NODE_TYPES.MemberExpression ? callee.object : callee, drizzleModule, scope);
}

function isImportedFrom(node: TSESTree.Expression, module: RegExp, scope: Scope.Scope | null): boolean {
  if (!scope || node.type !== AST_NODE_TYPES.Identifier) {
    return false;
  }

  const variable = findVariable(scope, node.name);
  if (!isLocalDeclaration(variable)) {
    return false;
  }

  return (
    variable?.defs.some(
      (def) =>
        def.type === 'ImportBinding' &&
        typeof def.parent.source.value === 'string' &&
        module.test(def.parent.source.value),
    ) ?? false
  );
}
