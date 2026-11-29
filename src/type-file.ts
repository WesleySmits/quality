import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';

import type { TypedRule } from './rule.types.ts';

export const typeFile: TypedRule<'runtime'> = {
  meta: {
    type: 'problem',
    docs: { description: 'Keep shared type contracts free of runtime code' },
    messages: { runtime: 'A .types.ts file contains only types and type imports or exports.' },
    schema: [],
  },
  create(context) {
    return {
      Program(program) {
        for (const statement of program.body) {
          if (!isTypeStatement(statement)) {
            context.report({ node: statement, messageId: 'runtime' });
          }
        }
      },
    };
  },
};

function isTypeStatement(node: TSESTree.ProgramStatement): boolean {
  if (node.type === AST_NODE_TYPES.ImportDeclaration) {
    return (
      node.importKind === 'type' ||
      (node.specifiers.length > 0 &&
        node.specifiers.every((item) => item.type === AST_NODE_TYPES.ImportSpecifier && item.importKind === 'type'))
    );
  }

  if (node.type === AST_NODE_TYPES.ExportNamedDeclaration) {
    return (
      node.exportKind === 'type' ||
      (node.declaration
        ? isTypeDeclaration(node.declaration)
        : node.specifiers.length > 0 && node.specifiers.every((item) => item.exportKind === 'type'))
    );
  }

  if (node.type === AST_NODE_TYPES.ExportAllDeclaration) {
    return node.exportKind === 'type';
  }

  return isTypeDeclaration(node);
}

function isTypeDeclaration(node: TSESTree.Node): boolean {
  return node.type === AST_NODE_TYPES.TSTypeAliasDeclaration || node.type === AST_NODE_TYPES.TSInterfaceDeclaration;
}
