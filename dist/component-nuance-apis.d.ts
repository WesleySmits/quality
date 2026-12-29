import type { TSESTree } from '@typescript-eslint/utils';
import type { Rule, Scope } from 'eslint';
import type { TypedRule } from './rule.types.ts';
export declare function staticPropertyName(node: TSESTree.MemberExpression): string | undefined;
export declare function staticEstreeKey(property: {
    computed: boolean;
    key: unknown;
}): string | undefined;
export declare function findVariable(scope: Scope.Scope | null, name: string): Scope.Variable | null;
export declare const isLocalDeclaration: (variable: Scope.Variable | null) => boolean;
export declare const isGlobal: (scope: Scope.Scope | null, name: string) => boolean;
/** True when `name` resolves to a binding outside `fn`, or to an implicit global. */
export declare function declaredOutside(scope: Scope.Scope | null, name: string, fn: unknown): boolean;
export declare function scopeOf(sourceCode: {
    getScope(node: Rule.Node): Scope.Scope;
}, node: unknown): Scope.Scope | null;
/**
 * Imperative browser timers inside presentation components frequently leak or encode fragile
 * timing assumptions. Use CSS transitions, event handlers or `useTimeout` from `@wesley/quality/react`.
 */
export declare const noComponentImperativeTimer: TypedRule<'timer'>;
export declare function isRuleNode(node: unknown): node is Rule.Node;
