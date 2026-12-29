import type { TSESLint, TSESTree } from '@typescript-eslint/utils';
import type { JSRuleDefinition } from 'eslint';
type TypedVisitor = {
    [Key in keyof TSESLint.RuleListener as string extends Key ? never : Key]: TSESLint.RuleListener[Key];
} & Record<string, {
    visit(node: TSESTree.Node): void;
}['visit'] | undefined>;
type RuleDefinition<MessageIds extends string, Options extends unknown[]> = JSRuleDefinition<{
    MessageIds: MessageIds;
    RuleOptions: Options;
}>;
/** Combine ESLint's rule context with the TypeScript parser's visitor nodes. */
export type TypedRule<MessageIds extends string, Options extends unknown[] = []> = Omit<RuleDefinition<MessageIds, Options>, 'create'> & {
    create(context: Parameters<RuleDefinition<MessageIds, Options>['create']>[0]): TypedVisitor;
};
export {};
