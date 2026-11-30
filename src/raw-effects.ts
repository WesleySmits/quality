import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { Rule, Scope } from 'eslint';

import {
  findVariable,
  isLocalDeclaration,
  scopeOf,
  staticEstreeKey,
  staticPropertyName,
} from './component-nuance-apis.ts';
import type { TypedRule } from './rule.types.ts';

interface SourceCode {
  getScope(node: Rule.Node): Scope.Scope;
}

const effectHooks = new Set(['useEffect', 'useLayoutEffect']);

function isValueReactImport(def: Scope.Definition): def is Scope.Definition & { type: 'ImportBinding' } {
  return (
    def.type === 'ImportBinding' &&
    def.parent.source.value === 'react' &&
    !('importKind' in def.parent && def.parent.importKind === 'type')
  );
}

function isReactNamespaceImport(def: Scope.Definition): boolean {
  return (
    isValueReactImport(def) &&
    (def.node.type === 'ImportDefaultSpecifier' || def.node.type === 'ImportNamespaceSpecifier')
  );
}

function importedEffect(def: Scope.Definition): string | undefined {
  if (
    !isValueReactImport(def) ||
    def.node.type !== 'ImportSpecifier' ||
    ('importKind' in def.node && def.node.importKind === 'type') ||
    def.node.imported.type !== 'Identifier'
  ) {
    return undefined;
  }

  return effectHooks.has(def.node.imported.name) ? def.node.imported.name : undefined;
}

function isReactNamespace(scope: Scope.Scope, name: string): boolean {
  const variable = findVariable(scope, name);
  if (!isLocalDeclaration(variable)) {
    return name === 'React';
  }

  return variable?.defs.some(isReactNamespaceImport) ?? false;
}

/** `const { useEffect: run } = React` binds `run` to the effect hook. */
function destructuredEffect(
  def: Scope.Definition,
  variable: Scope.Variable,
  sourceCode: SourceCode,
): string | undefined {
  if (def.type !== 'Variable') {
    return undefined;
  }

  const { id, init } = def.node;
  if (id.type !== 'ObjectPattern' || init?.type !== 'Identifier') {
    return undefined;
  }

  if (!isReactNamespace(scopeOf(sourceCode, init) ?? variable.scope, init.name)) {
    return undefined;
  }

  return id.properties
    .map((prop) => {
      if (prop.type !== 'Property') {
        return undefined;
      }

      // `{ useEffect = fallback }` binds through an AssignmentPattern.
      const target = prop.value.type === 'AssignmentPattern' ? prop.value.left : prop.value;

      return target.type === 'Identifier' && target.name === variable.name ? staticEstreeKey(prop) : undefined;
    })
    .find((key) => key !== undefined && effectHooks.has(key));
}

function effectIdentifier(scope: Scope.Scope, name: string, sourceCode: SourceCode): string | undefined {
  const variable = findVariable(scope, name);
  if (variable === null || !isLocalDeclaration(variable)) {
    return effectHooks.has(name) ? name : undefined;
  }

  return variable.defs
    .map((def) => importedEffect(def) ?? destructuredEffect(def, variable, sourceCode))
    .find((hook) => hook !== undefined);
}

/**
 * Components and hooks reach side effects only through the tested primitives in `@wesley/quality/react`,
 * which own setup, cleanup and the latest callback. Everything else is derived during render or runs in
 * an event handler, a route loader or the query layer.
 */
export const noRawEffects: TypedRule<'rawEffect'> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Disallow raw useEffect and useLayoutEffect outside the shared effect primitives' },
    messages: {
      rawEffect:
        'Remove this raw {{name}}. Derive the value during render, run the action in its event handler, load data in the route loader or query layer, or use a primitive from @wesley/quality/react.',
    },
    schema: [],
  },
  create(context) {
    const { sourceCode } = context;

    return {
      CallExpression(node) {
        const scope = scopeOf(sourceCode, node);
        if (scope === null) {
          return;
        }

        const { callee } = node;
        let name: string | undefined;
        if (callee.type === AST_NODE_TYPES.Identifier) {
          name = effectIdentifier(scope, callee.name, sourceCode);
        } else if (
          callee.type === AST_NODE_TYPES.MemberExpression &&
          callee.object.type === AST_NODE_TYPES.Identifier &&
          isReactNamespace(scope, callee.object.name)
        ) {
          const property = staticPropertyName(callee);
          name = property !== undefined && effectHooks.has(property) ? property : undefined;
        }

        if (name !== undefined) {
          context.report({ node, messageId: 'rawEffect', data: { name } });
        }
      },
    };
  },
};
