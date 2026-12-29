import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';
import path from 'node:path';

import type { TypedRule } from './rule.types.ts';

interface Declared {
  kind: 'class' | 'function';
  name: string | undefined;
  node: TSESTree.ProgramStatement | TSESTree.VariableDeclarator;
}

/**
 * The expression inside any TypeScript type wrappers.
 */
export function unwrap(node: TSESTree.Node | null): TSESTree.Node | null {
  if (
    node?.type === AST_NODE_TYPES.TSAsExpression ||
    node?.type === AST_NODE_TYPES.TSNonNullExpression ||
    node?.type === AST_NODE_TYPES.TSSatisfiesExpression ||
    node?.type === AST_NODE_TYPES.TSTypeAssertion
  ) {
    return unwrap(node.expression);
  }

  return node;
}

function className(node: TSESTree.ClassDeclaration | TSESTree.ClassExpression): string | undefined {
  return node.id?.name;
}

/**
 * A class or function a variable holds, such as `const run = () => {}`.
 */
function declaredBy(declarator: TSESTree.VariableDeclarator): Declared[] {
  const value = unwrap(declarator.init);
  const name = declarator.id.type === AST_NODE_TYPES.Identifier ? declarator.id.name : undefined;
  if (value?.type === AST_NODE_TYPES.ClassExpression) {
    return [{ kind: 'class', name: className(value) ?? name, node: declarator }];
  }

  if (value?.type === AST_NODE_TYPES.ArrowFunctionExpression || value?.type === AST_NODE_TYPES.FunctionExpression) {
    return [{ kind: 'function', name, node: declarator }];
  }

  return [];
}

/**
 * The declaration a top-level statement holds, looking through `export`.
 */
function declarationOf(statement: TSESTree.ProgramStatement): TSESTree.Node | null {
  if (
    statement.type === AST_NODE_TYPES.ExportNamedDeclaration ||
    statement.type === AST_NODE_TYPES.ExportDefaultDeclaration
  ) {
    return statement.declaration;
  }

  return statement;
}

/**
 * The classes and functions a top-level statement declares.
 */
function declared(statement: TSESTree.ProgramStatement): Declared[] {
  const declaration = declarationOf(statement);
  const value = unwrap(declaration);
  if (!value) {
    return [];
  }

  if (value.type === AST_NODE_TYPES.ClassDeclaration || value.type === AST_NODE_TYPES.ClassExpression) {
    return [{ kind: 'class', name: className(value), node: statement }];
  }

  if (
    value.type === AST_NODE_TYPES.FunctionDeclaration ||
    value.type === AST_NODE_TYPES.ArrowFunctionExpression ||
    value.type === AST_NODE_TYPES.FunctionExpression
  ) {
    return [{ kind: 'function', name: undefined, node: statement }];
  }

  if (declaration?.type === AST_NODE_TYPES.VariableDeclaration) {
    return declaration.declarations.flatMap(declaredBy);
  }

  return [];
}

/**
 * A file with a class holds only that class, named after it: `AuthError.ts`
 * for `class AuthError`. Types and constants may sit beside it; helper
 * functions become methods. `max-classes-per-file` allows one class.
 */
export const classFile: TypedRule<'filename' | 'uppercase' | 'anonymous' | 'function'> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Give each class its own file, named after the class' },
    messages: {
      filename: 'Name this file {{name}}{{extension}}, after its class.',
      uppercase: 'A class filename must start with a capital letter.',
      anonymous: 'Give this class a name so its filename can match.',
      function: 'A class file holds only the class; make this a method of {{name}}.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program(program) {
        const found = program.body.flatMap(declared);
        const theClass = found.find(({ kind }) => kind === 'class');
        if (!theClass) {
          return;
        }

        const { name } = theClass;
        const extension = path.extname(context.filename);
        const basename = path.basename(context.filename, extension);
        if (!/^[A-Z]/.test(basename)) {
          context.report({ node: theClass.node, messageId: 'uppercase' });
        }

        if (!name) {
          context.report({ node: theClass.node, messageId: 'anonymous' });
        } else if (basename !== name) {
          context.report({ node: theClass.node, messageId: 'filename', data: { name, extension } });
        }

        for (const { node } of found.filter(({ kind }) => kind === 'function')) {
          context.report({ node, messageId: 'function', data: { name: name ?? 'the class' } });
        }
      },
    };
  },
};
