import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';

import { isHandlerName } from './event-handler-method.ts';
import type { TypedRule } from './rule.types.ts';

interface PrivateMethodInfo {
  bareName: string | undefined;
  displayName: string;
}

/**
 * Inside a class, `#handle*` (and any `private handle*`) instance methods sit at the
 * bottom of the private-method block, after all non-handler private instance methods.
 * Matches `@typescript-eslint/member-ordering`'s private-instance-method group (including
 * arrow/function class fields), so the two rules never conflict.
 */
export const classHandlersLast: TypedRule<'handlersLast'> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Place private #handle* event-handler methods after other private instance methods' },
    messages: {
      handlersLast:
        'Place private method {{method}} before event handler {{handler}}. Keep #handle* methods at the bottom of the private methods.',
    },
    schema: [],
  },
  create(context) {
    return {
      ClassBody(body) {
        let firstHandler: string | undefined;
        for (const element of body.body) {
          const info = privateInstanceMethod(element);
          if (!info) {
            continue;
          }

          if (info.bareName !== undefined && isHandlerName(info.bareName)) {
            firstHandler ??= info.displayName;
            continue;
          }

          if (firstHandler !== undefined) {
            context.report({
              node: element,
              messageId: 'handlersLast',
              data: { method: info.displayName, handler: firstHandler },
            });
          }
        }
      },
    };
  },
};

function staticKeyName(node: TSESTree.MethodDefinition | TSESTree.PropertyDefinition): string | undefined {
  if (!node.computed && node.key.type === AST_NODE_TYPES.Identifier) {
    return node.key.name;
  }

  if (node.key.type === AST_NODE_TYPES.Literal && typeof node.key.value === 'string') {
    return node.key.value;
  }

  if (node.key.type === AST_NODE_TYPES.TemplateLiteral && node.key.expressions.length === 0) {
    return node.key.quasis[0]?.value.cooked ?? undefined;
  }

  return undefined;
}

function isInstanceMethodNode(
  element: TSESTree.ClassElement,
): element is TSESTree.MethodDefinition | TSESTree.PropertyDefinition {
  if (element.type === AST_NODE_TYPES.MethodDefinition) {
    return (
      element.kind === 'method' &&
      !element.static &&
      element.value.type !== AST_NODE_TYPES.TSEmptyBodyFunctionExpression
    );
  }

  if (element.type === AST_NODE_TYPES.PropertyDefinition) {
    return (
      !element.static &&
      (element.value?.type === AST_NODE_TYPES.ArrowFunctionExpression ||
        element.value?.type === AST_NODE_TYPES.FunctionExpression)
    );
  }

  return false;
}

function privateInstanceMethod(element: TSESTree.ClassElement): PrivateMethodInfo | undefined {
  if (!isInstanceMethodNode(element)) {
    return undefined;
  }

  if (element.key.type === AST_NODE_TYPES.PrivateIdentifier) {
    return { bareName: element.key.name, displayName: `#${element.key.name}` };
  }

  if (element.accessibility !== 'private') {
    return undefined;
  }

  const bareName = staticKeyName(element);

  return { bareName, displayName: bareName ?? '[computed]' };
}
