import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import type { Rule, Scope } from 'eslint';

import { findVariable, isLocalDeclaration, isRuleNode, scopeOf, staticPropertyName } from './component-nuance-apis.ts';
import type { TypedRule } from './rule.types.ts';

const isGlobal = (scope: Scope.Scope | null, name: string): boolean => !isLocalDeclaration(findVariable(scope, name));

/** True when `name` resolves to a binding outside `fn`, or to an implicit global. */
function declaredOutside(scope: Scope.Scope | null, name: string, fn: unknown): boolean {
  const variable = findVariable(scope, name);
  for (let current = isLocalDeclaration(variable) ? variable?.scope : null; current; current = current.upper) {
    if (Object.is(current.block, fn)) {
      return false;
    }
  }

  return true;
}

function capturesOuterThis(scope: Scope.Scope | null, executor: unknown): boolean {
  for (let current = scope; current; current = current.upper) {
    if (
      current.type === 'class-field-initializer' ||
      current.type === 'class-static-block' ||
      (current.type === 'function' && current.block.type !== 'ArrowFunctionExpression')
    ) {
      return false;
    }

    if (Object.is(current.block, executor)) {
      return true;
    }
  }

  return false;
}

function outlivesExecutor(target: TSESTree.Node, scope: Scope.Scope | null, executor: unknown): boolean {
  if (target.type === AST_NODE_TYPES.MemberExpression && /^on[a-zA-Z]/u.test(staticPropertyName(target) ?? '')) {
    return false;
  }

  let root = target;
  while (root.type === AST_NODE_TYPES.MemberExpression) {
    root = root.object;
  }

  return (
    (root.type === AST_NODE_TYPES.ThisExpression && capturesOuterThis(scope, executor)) ||
    (root.type === AST_NODE_TYPES.Identifier && declaredOutside(scope, root.name, executor))
  );
}

/** The `new Promise(executor)` whose executor declares `def` as a parameter. */
function promiseExecutor(def: Scope.Definition | undefined, scope: Scope.Scope | null): unknown {
  if (def?.type !== 'Parameter' || !isRuleNode(def.node)) {
    return undefined;
  }

  const { parent } = def.node;
  const isPromise =
    parent.type === 'NewExpression' &&
    parent.arguments[0] === def.node &&
    parent.callee.type === 'Identifier' &&
    parent.callee.name === 'Promise' &&
    isGlobal(scope, 'Promise');

  return isPromise ? def.node : undefined;
}

/** Flags only the deferred pattern: an executor that hands `resolve` or `reject` to an outer binding. */
export const preferPromiseWithResolvers: TypedRule<'deferred'> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Prefer Promise.withResolvers() over leaking resolve or reject out of a Promise executor' },
    messages: {
      deferred: 'Use Promise.withResolvers() instead of moving {{name}} out of the Promise executor.',
    },
    schema: [],
  },
  create(context) {
    return {
      AssignmentExpression(node) {
        if (node.operator !== '=' || node.right.type !== AST_NODE_TYPES.Identifier) {
          return;
        }

        const scope = scopeOf(context.sourceCode, node);
        const { name } = node.right;
        const executor = promiseExecutor(findVariable(scope, name)?.defs[0], scope);
        if (executor !== undefined && outlivesExecutor(node.left, scope, executor)) {
          context.report({ node, messageId: 'deferred', data: { name } });
        }
      },
    };
  },
};

type Callback = Extract<Rule.Node, { type: 'ArrowFunctionExpression' | 'FunctionExpression' }>;
type Member = Extract<Rule.Node, { type: 'MemberExpression' }>;
/** Where the controller is declared: its scope and the statement right after its declaration. */
interface Declaration {
  scope: Scope.Scope | null;
  next: unknown;
}

function isCallback(node: Rule.Node | null): node is Callback {
  return (
    (node?.type === 'ArrowFunctionExpression' || (node?.type === 'FunctionExpression' && !node.generator)) &&
    node.params.length === 0
  );
}

/** The parameterless callback whose whole body is `call`: `() => call` or `() => { call; }`. */
function callbackAround(call: Rule.Node): Callback | undefined {
  const { parent } = call;
  if (parent?.type !== 'ExpressionStatement') {
    return isCallback(parent) && parent.body === call ? parent : undefined;
  }

  const block = parent.parent;
  const fn = block.type === 'BlockStatement' && block.body.length === 1 ? block.parent : null;

  return isCallback(fn) && fn.body === block ? fn : undefined;
}

function isTimerDelay(delay: unknown): boolean {
  if (!isRuleNode(delay) || delay.type !== 'Literal' || typeof delay.value !== 'number') {
    return false;
  }

  return Number.isInteger(delay.value) && delay.value >= 0 && delay.value <= 2_147_483_647;
}

/**
 * A global `setTimeout(callback, ms)` statement right after the declaration, so no `clearTimeout` can cancel
 * it and the countdown starts with the controller, as `AbortSignal.timeout(ms)` would.
 */
function isTimeoutStatement(timer: Rule.Node | undefined, callback: Callback, declaration: Declaration): boolean {
  return (
    timer?.type === 'CallExpression' &&
    timer.arguments[0] === callback &&
    timer.arguments.length === 2 &&
    isTimerDelay(timer.arguments[1]) &&
    timer.callee.type === 'Identifier' &&
    timer.callee.name === 'setTimeout' &&
    timer.parent.type === 'ExpressionStatement' &&
    Object.is(timer.parent, declaration.next) &&
    isGlobal(declaration.scope, 'setTimeout')
  );
}

/** `controller.abort()` as the whole body of an uncancellable `setTimeout` callback. */
function isTimerAbort(call: Rule.Node, member: Member, declaration: Declaration): boolean {
  if (call.type !== 'CallExpression' || call.callee !== member || call.arguments.length > 0) {
    return false;
  }

  const callback = callbackAround(call);

  return callback !== undefined && isTimeoutStatement(callback.parent, callback, declaration);
}

/** `identifier.property` as a plain, non-computed access. */
function memberOf(identifier: unknown): Member | undefined {
  const member = isRuleNode(identifier) ? identifier.parent : undefined;

  return member?.type === 'MemberExpression' && member.object === identifier && !member.computed ? member : undefined;
}

function referenceUse(identifier: unknown, declaration: Declaration): 'signal' | 'timeout' | 'other' {
  const member = memberOf(identifier);
  const property = member?.property.type === 'Identifier' ? member.property.name : undefined;
  if (member === undefined) {
    return 'other';
  }

  if (property === 'signal') {
    return member.parent.type === 'AssignmentExpression' && member.parent.left === member ? 'other' : 'signal';
  }

  return property === 'abort' && isTimerAbort(member.parent, member, declaration) ? 'timeout' : 'other';
}

function nextStatement(declarator: TSESTree.VariableDeclarator): TSESTree.Node | undefined {
  const declaration = declarator.parent;
  const list = declaration.parent;
  if (
    declaration.declarations.at(-1) !== declarator ||
    (list.type !== AST_NODE_TYPES.BlockStatement && list.type !== AST_NODE_TYPES.Program)
  ) {
    return undefined;
  }

  const statements: readonly TSESTree.Node[] = list.body;

  return statements[statements.indexOf(declaration) + 1];
}

function isAbortController(node: TSESTree.Expression | null, scope: Scope.Scope | null): boolean {
  return (
    node?.type === AST_NODE_TYPES.NewExpression &&
    node.callee.type === AST_NODE_TYPES.Identifier &&
    node.callee.name === 'AbortController' &&
    isGlobal(scope, 'AbortController')
  );
}

/** Flags an AbortController whose only abort is one uncancellable timer and whose only other use is `.signal`. */
export const preferAbortSignalTimeout: TypedRule<'timeoutOnly'> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Prefer AbortSignal.timeout() over an AbortController that only aborts on a timer' },
    messages: {
      timeoutOnly:
        'Consider AbortSignal.timeout(ms) only if TimeoutError is acceptable and the timer need not keep the Node.js event loop alive.',
    },
    schema: [],
  },
  create(context) {
    return {
      VariableDeclarator(node) {
        const scope = scopeOf(context.sourceCode, node);
        const { id, init } = node;
        if (id.type !== AST_NODE_TYPES.Identifier || init === null || !isAbortController(init, scope)) {
          return;
        }

        const declaration = { scope, next: nextStatement(node) };
        const uses = (findVariable(scope, id.name)?.references ?? [])
          .filter((reference) => !Object.is(reference.identifier, id))
          .map((reference) => referenceUse(reference.identifier, declaration));
        if (
          uses.includes('signal') &&
          !uses.includes('other') &&
          uses.filter((use) => use === 'timeout').length === 1
        ) {
          context.report({ node: init, messageId: 'timeoutOnly' });
        }
      },
    };
  },
};
