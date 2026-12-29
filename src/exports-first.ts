import { AST_NODE_TYPES } from '@typescript-eslint/utils';
import type { TSESTree } from '@typescript-eslint/utils';

import { unwrap } from './class-file.ts';
import type { TypedRule } from './rule.types.ts';

interface FunctionEntry {
  exported: boolean;
  isDefault: boolean;
  name: string;
  node: TSESTree.Node;
}

/**
 * In modules with top-level functions (and no class), exported functions and exported
 * arrow/function variables come before module-private helper functions.
 */
export const exportsFirst: TypedRule<'exportsFirst' | 'defaultExportFirst'> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Place exported top-level functions before module-private helper functions' },
    messages: {
      exportsFirst:
        'Move exported function {{name}} above private helper {{helper}}. Place exported functions before module-private helpers.',
      defaultExportFirst:
        'Move the default exported function above private helper {{helper}}. Place exported functions before module-private helpers.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program(program) {
        if (program.body.some(hasTopLevelClass)) {
          return;
        }

        const deferredExports = collectDeferredExports(program.body);
        const functions = program.body.flatMap((statement) => topLevelFunctions(statement, deferredExports));
        let firstHelper: string | undefined;
        for (const entry of functions) {
          if (!entry.exported) {
            firstHelper ??= entry.name;
            continue;
          }

          if (firstHelper !== undefined) {
            context.report({
              node: entry.node,
              messageId: entry.isDefault ? 'defaultExportFirst' : 'exportsFirst',
              data: entry.isDefault ? { helper: firstHelper } : { name: entry.name, helper: firstHelper },
            });
          }
        }
      },
    };
  },
};

function isFunctionExpression(node: TSESTree.Node | null): boolean {
  return node?.type === AST_NODE_TYPES.ArrowFunctionExpression || node?.type === AST_NODE_TYPES.FunctionExpression;
}

function hasTopLevelClass(statement: TSESTree.ProgramStatement): boolean {
  const declaration =
    statement.type === AST_NODE_TYPES.ExportNamedDeclaration ||
    statement.type === AST_NODE_TYPES.ExportDefaultDeclaration
      ? statement.declaration
      : statement;
  const value = unwrap(declaration);
  if (value?.type === AST_NODE_TYPES.ClassDeclaration || value?.type === AST_NODE_TYPES.ClassExpression) {
    return true;
  }

  return (
    declaration?.type === AST_NODE_TYPES.VariableDeclaration &&
    declaration.declarations.some((declarator) => unwrap(declarator.init)?.type === AST_NODE_TYPES.ClassExpression)
  );
}

function deferredExportNames(statement: TSESTree.ProgramStatement): string[] {
  if (
    statement.type === AST_NODE_TYPES.ExportNamedDeclaration &&
    !statement.declaration &&
    !statement.source &&
    statement.exportKind !== 'type'
  ) {
    return statement.specifiers
      .filter((specifier) => specifier.exportKind !== 'type')
      .map((specifier) => specifier.local.name);
  }

  if (statement.type === AST_NODE_TYPES.ExportDefaultDeclaration) {
    const target = unwrap(statement.declaration);

    return target?.type === AST_NODE_TYPES.Identifier ? [target.name] : [];
  }

  return [];
}

function collectDeferredExports(statements: readonly TSESTree.ProgramStatement[]): Set<string> {
  return new Set(statements.flatMap(deferredExportNames));
}

function variableFunctions(
  declaration: TSESTree.VariableDeclaration,
  statement: TSESTree.ProgramStatement,
  isExported: (name: string | undefined) => boolean,
): FunctionEntry[] {
  const single = declaration.declarations.length === 1;

  return declaration.declarations.flatMap((declarator) => {
    if (!isFunctionExpression(unwrap(declarator.init))) {
      return [];
    }

    const name = declarator.id.type === AST_NODE_TYPES.Identifier ? declarator.id.name : undefined;

    return [
      {
        exported: isExported(name),
        isDefault: false,
        name: name ?? 'anonymous',
        node: single ? statement : declarator,
      },
    ];
  });
}

function exportedNamedFunctions(statement: TSESTree.ExportNamedDeclaration): FunctionEntry[] {
  if (statement.exportKind === 'type' || !statement.declaration) {
    return [];
  }

  if (statement.declaration.type === AST_NODE_TYPES.FunctionDeclaration) {
    return [{ exported: true, isDefault: false, name: statement.declaration.id?.name ?? 'anonymous', node: statement }];
  }

  if (statement.declaration.type === AST_NODE_TYPES.VariableDeclaration) {
    return variableFunctions(statement.declaration, statement, () => true);
  }

  return [];
}

function exportedDefaultFunctions(statement: TSESTree.ExportDefaultDeclaration): FunctionEntry[] {
  const value = unwrap(statement.declaration);
  if (value?.type === AST_NODE_TYPES.FunctionDeclaration) {
    return value.id
      ? [{ exported: true, isDefault: false, name: value.id.name, node: statement }]
      : [{ exported: true, isDefault: true, name: 'default', node: statement }];
  }

  if (value?.type === AST_NODE_TYPES.FunctionExpression) {
    return value.id
      ? [{ exported: true, isDefault: false, name: value.id.name, node: statement }]
      : [{ exported: true, isDefault: true, name: 'default', node: statement }];
  }

  if (value?.type === AST_NODE_TYPES.ArrowFunctionExpression) {
    return [{ exported: true, isDefault: true, name: 'default', node: statement }];
  }

  return [];
}

function topLevelFunctions(
  statement: TSESTree.ProgramStatement,
  deferredExports: ReadonlySet<string>,
): FunctionEntry[] {
  if (statement.type === AST_NODE_TYPES.ExportNamedDeclaration) {
    return exportedNamedFunctions(statement);
  }

  if (statement.type === AST_NODE_TYPES.ExportDefaultDeclaration) {
    return exportedDefaultFunctions(statement);
  }

  if (statement.type === AST_NODE_TYPES.FunctionDeclaration) {
    const { name } = statement.id;

    return [{ exported: deferredExports.has(name), isDefault: false, name, node: statement }];
  }

  if (statement.type === AST_NODE_TYPES.VariableDeclaration) {
    return variableFunctions(statement, statement, (name) => name !== undefined && deferredExports.has(name));
  }

  return [];
}
