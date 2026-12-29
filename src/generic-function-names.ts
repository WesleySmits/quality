import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';

import { unwrap } from './class-file.ts';
import type { TypedRule } from './rule.types.ts';

const genericNames = new Set(['process', 'execute', 'handleData', 'runAlgorithm', 'resolve']);
const contractParents = new Set<TSESTree.Node['type']>([
  AST_NODE_TYPES.TSSatisfiesExpression,
  AST_NODE_TYPES.TSTypeAssertion,
  AST_NODE_TYPES.CallExpression,
  AST_NODE_TYPES.NewExpression,
]);

function memberName(key: TSESTree.Node, computed: boolean): string | undefined {
  if ((!computed && key.type === AST_NODE_TYPES.Identifier) || key.type === AST_NODE_TYPES.PrivateIdentifier) {
    return key.name;
  }

  if (key.type === AST_NODE_TYPES.TemplateLiteral && key.expressions.length === 0) {
    return key.quasis[0]?.value.cooked ?? undefined;
  }

  return key.type === AST_NODE_TYPES.Literal && typeof key.value === 'string' ? key.value : undefined;
}

function isConstAssertion(annotation: TSESTree.TypeNode): boolean {
  return (
    annotation.type === AST_NODE_TYPES.TSTypeReference &&
    annotation.typeName.type === AST_NODE_TYPES.Identifier &&
    annotation.typeName.name === 'const'
  );
}

/** An explicit type on a container or factory can prescribe the method names of its objects. */
function hasObjectContract(expression: TSESTree.Expression): boolean {
  const { parent } = expression;
  if (contractParents.has(parent.type)) {
    return true;
  }

  if (parent.type === AST_NODE_TYPES.TSAsExpression) {
    return !isConstAssertion(parent.typeAnnotation) || hasObjectContract(parent);
  }

  if (parent.type === AST_NODE_TYPES.ArrayExpression) {
    return hasObjectContract(parent);
  }

  if (parent.type === AST_NODE_TYPES.VariableDeclarator) {
    return Boolean(parent.id.typeAnnotation);
  }

  if (parent.type === AST_NODE_TYPES.Property && parent.parent.type === AST_NODE_TYPES.ObjectExpression) {
    return hasObjectContract(parent.parent);
  }

  if (parent.type === AST_NODE_TYPES.ReturnStatement) {
    return hasReturnContract(parent);
  }

  return parent.type === AST_NODE_TYPES.ArrowFunctionExpression && hasFactoryContract(parent);
}

function hasFactoryContract(factory: TSESTree.FunctionLike): boolean {
  if (factory.returnType) {
    return true;
  }

  return (
    (factory.type === AST_NODE_TYPES.ArrowFunctionExpression || factory.type === AST_NODE_TYPES.FunctionExpression) &&
    hasObjectContract(factory)
  );
}

function hasReturnContract(node: TSESTree.Node): boolean {
  const { parent } = node;
  if (!parent) {
    return false;
  }

  if (
    parent.type === AST_NODE_TYPES.FunctionDeclaration ||
    parent.type === AST_NODE_TYPES.FunctionExpression ||
    parent.type === AST_NODE_TYPES.ArrowFunctionExpression
  ) {
    return hasFactoryContract(parent);
  }

  return parent.type !== AST_NODE_TYPES.Program && hasReturnContract(parent);
}

function isContractMember(member: TSESTree.MethodDefinition | TSESTree.PropertyDefinition): boolean {
  if (member.override) {
    return true;
  }

  if (member.key.type === AST_NODE_TYPES.PrivateIdentifier || member.accessibility === 'private') {
    return false;
  }

  const owner = member.parent.parent;

  return owner.superClass !== null || (!member.static && owner.implements.length > 0);
}

function isFunction(node: TSESTree.Node | null): boolean {
  const value = unwrap(node);

  return value?.type === AST_NODE_TYPES.ArrowFunctionExpression || value?.type === AST_NODE_TYPES.FunctionExpression;
}

function isRepeatedBinding(node: TSESTree.FunctionExpression): boolean {
  let { parent } = node;
  while (parent.parent && unwrap(parent) === node) {
    parent = parent.parent;
  }

  if (
    parent.type === AST_NODE_TYPES.Property ||
    parent.type === AST_NODE_TYPES.PropertyDefinition ||
    parent.type === AST_NODE_TYPES.MethodDefinition
  ) {
    return memberName(parent.key, parent.computed) === node.id?.name;
  }

  return (
    parent.type === AST_NODE_TYPES.VariableDeclarator &&
    parent.id.type === AST_NODE_TYPES.Identifier &&
    parent.id.name === node.id?.name
  );
}

/** Check declarations only. Calls, callback parameters and contract members keep their API names. */
export const noGenericFunctionNames: TypedRule<'genericName'> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Name functions after their domain action instead of a generic operation' },
    messages: { genericName: 'Rename {{name}} to the business action this function performs.' },
    schema: [],
  },
  create(context) {
    function reportName(node: TSESTree.Node, name: string | undefined): void {
      if (name !== undefined && genericNames.has(name)) {
        context.report({ node, messageId: 'genericName', data: { name } });
      }
    }

    return {
      FunctionDeclaration(node) {
        if (node.id) {
          reportName(node.id, node.id.name);
        }
      },
      FunctionExpression(node) {
        if (node.id && !isRepeatedBinding(node)) {
          reportName(node.id, node.id.name);
        }
      },
      VariableDeclarator(node) {
        if (node.id.type === AST_NODE_TYPES.Identifier && isFunction(node.init)) {
          reportName(node.id, node.id.name);
        }
      },
      MethodDefinition(node) {
        if (node.kind === 'method' && isFunction(node.value) && !isContractMember(node)) {
          reportName(node.key, memberName(node.key, node.computed));
        }
      },
      PropertyDefinition(node) {
        if (isFunction(node.value) && !isContractMember(node)) {
          reportName(node.key, memberName(node.key, node.computed));
        }
      },
      Property(node) {
        if (
          node.parent.type === AST_NODE_TYPES.ObjectExpression &&
          node.kind === 'init' &&
          isFunction(node.value) &&
          !hasObjectContract(node.parent)
        ) {
          reportName(node.key, memberName(node.key, node.computed));
        }
      },
    };
  },
};
