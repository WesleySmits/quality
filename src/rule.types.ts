import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import type { JSRuleDefinition } from 'eslint';

type TypedVisitor = {
  [Key in keyof TSESLint.RuleListener as string extends Key ? never : Key]: TSESLint.RuleListener[Key];
} & Record<string, { visit(node: TSESTree.Node): void }['visit'] | undefined>;

// ESLint 10 supplies the context; the TypeScript parser supplies visitor nodes.
export type TypedRule<MessageIds extends string> = Omit<
  JSRuleDefinition<{ MessageIds: MessageIds; RuleOptions: [] }>,
  'create'
> & {
  create(context: Parameters<JSRuleDefinition<{ MessageIds: MessageIds; RuleOptions: [] }>['create']>[0]): TypedVisitor;
};
