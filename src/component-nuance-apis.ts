import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import type { Rule, Scope } from 'eslint';
import path from 'node:path';

import type { TypedRule } from './rule.types.ts';

const hookFilePattern = /^use[A-Z0-9].*\.[cm]?[jt]sx?$/;
const timerGlobals = new Set(['setTimeout', 'setInterval', 'requestAnimationFrame', 'requestIdleCallback']);
const globalHosts = new Set(['window', 'globalThis', 'self']);

const isHookFile = (filename: string): boolean => hookFilePattern.test(path.basename(filename));

function isRuleNode(node: unknown): node is Rule.Node {
  return typeof node === 'object' && node !== null && 'type' in node;
}

function staticStringValue(node: unknown): string | undefined {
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

function staticPropertyName(node: TSESTree.MemberExpression): string | undefined {
  if (!node.computed && node.property.type === AST_NODE_TYPES.Identifier) {
    return node.property.name;
  }

  return node.computed ? staticStringValue(node.property) : undefined;
}

function staticEstreeKey(property: { computed: boolean; key: unknown }): string | undefined {
  if (!property.computed && isRuleNode(property.key) && property.key.type === 'Identifier') {
    return property.key.name;
  }

  return staticStringValue(property.key);
}

function findVariable(scope: Scope.Scope | null, name: string): Scope.Variable | null {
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

const isLocalDeclaration = (variable: Scope.Variable | null): boolean => variable !== null && variable.defs.length > 0;

function isValueReactImport(def: Scope.Definition): boolean {
  if (def.type !== 'ImportBinding' || def.parent.source.value !== 'react') {
    return false;
  }

  return !('importKind' in def.parent && def.parent.importKind === 'type');
}

function matchesReactImportDef(def: Scope.Definition, kind: 'useEffect' | 'namespace'): boolean {
  if (!isValueReactImport(def) || def.type !== 'ImportBinding') {
    return false;
  }

  if (kind === 'namespace') {
    return def.node.type === 'ImportDefaultSpecifier' || def.node.type === 'ImportNamespaceSpecifier';
  }

  if (def.node.type !== 'ImportSpecifier' || ('importKind' in def.node && def.node.importKind === 'type')) {
    return false;
  }

  return def.node.imported.type === 'Identifier' && def.node.imported.name === 'useEffect';
}

function isReactNamespaceIdentifier(scope: Scope.Scope, name: string): boolean {
  const variable = findVariable(scope, name);
  if (!isLocalDeclaration(variable)) {
    return name === 'React';
  }

  return variable?.defs.some((def) => matchesReactImportDef(def, 'namespace')) ?? false;
}

function destructuresUseEffect(
  def: Scope.Definition,
  variable: Scope.Variable,
  sourceCode: { getScope(node: Rule.Node): Scope.Scope },
): boolean {
  if (def.type !== 'Variable') {
    return false;
  }

  const { id, init } = def.node;
  if (id.type !== 'ObjectPattern' || init?.type !== 'Identifier') {
    return false;
  }

  const initScope = scopeOf(sourceCode, init) ?? variable.scope;
  if (!isReactNamespaceIdentifier(initScope, init.name)) {
    return false;
  }

  return id.properties.some(
    (prop) =>
      prop.type === 'Property' &&
      staticEstreeKey(prop) === 'useEffect' &&
      prop.value.type === 'Identifier' &&
      prop.value.name === variable.name,
  );
}

function isReactUseEffectIdentifier(
  scope: Scope.Scope,
  name: string,
  sourceCode: { getScope(node: Rule.Node): Scope.Scope },
): boolean {
  const variable = findVariable(scope, name);
  if (!isLocalDeclaration(variable)) {
    return name === 'useEffect';
  }

  return (
    variable !== null &&
    (variable.defs.some((def) => matchesReactImportDef(def, 'useEffect')) ||
      variable.defs.some((def) => destructuresUseEffect(def, variable, sourceCode)))
  );
}

function scopeOf(sourceCode: { getScope(node: Rule.Node): Scope.Scope }, node: unknown): Scope.Scope | null {
  return isRuleNode(node) ? sourceCode.getScope(node) : null;
}

/**
 * UI components under `src/components/` should derive values during render, respond in event
 * handlers, or isolate external-system synchronization in a dedicated `use*.ts(x)` hook file.
 */
export const noComponentUseEffect: TypedRule<'useEffect'> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Disallow raw useEffect calls inside UI component files' },
    messages: {
      useEffect:
        'Avoid raw useEffect in UI components. Derive values during render, handle user actions in event handlers, or isolate external-system synchronization in a dedicated use*.ts hook.',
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
        if (scope === null) {
          return;
        }

        const { callee } = node;
        if (
          callee.type === AST_NODE_TYPES.Identifier &&
          isReactUseEffectIdentifier(scope, callee.name, context.sourceCode)
        ) {
          context.report({ node, messageId: 'useEffect' });

          return;
        }

        if (
          callee.type === AST_NODE_TYPES.MemberExpression &&
          callee.object.type === AST_NODE_TYPES.Identifier &&
          staticPropertyName(callee) === 'useEffect' &&
          isReactNamespaceIdentifier(scope, callee.object.name)
        ) {
          context.report({ node, messageId: 'useEffect' });
        }
      },
    };
  },
};

function imperativeTimerName(callee: TSESTree.Expression, scope: Scope.Scope): string | undefined {
  if (callee.type === AST_NODE_TYPES.Identifier && timerGlobals.has(callee.name)) {
    return isLocalDeclaration(findVariable(scope, callee.name)) ? undefined : callee.name;
  }

  if (
    callee.type === AST_NODE_TYPES.MemberExpression &&
    callee.object.type === AST_NODE_TYPES.Identifier &&
    globalHosts.has(callee.object.name) &&
    !isLocalDeclaration(findVariable(scope, callee.object.name))
  ) {
    const property = staticPropertyName(callee);

    return property !== undefined && timerGlobals.has(property) ? property : undefined;
  }

  return undefined;
}

/**
 * Imperative browser timers inside presentation components frequently leak or encode fragile
 * timing assumptions. Use CSS transitions/events or encapsulate setup/cleanup in a `use*.ts` hook.
 */
export const noComponentImperativeTimer: TypedRule<'timer'> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Disallow imperative browser timers inside UI component files' },
    messages: {
      timer:
        'Avoid imperative {{name}} in UI components. Prefer CSS transitions or event handlers, or encapsulate timer setup and cleanup in a dedicated use*.ts hook.',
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
