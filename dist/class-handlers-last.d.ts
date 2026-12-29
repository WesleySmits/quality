import type { TypedRule } from './rule.types.ts';
/**
 * Inside a class, `#handle*` (and any `private handle*`) instance methods sit at the
 * bottom of the private-method block, after all non-handler private instance methods.
 * Matches `@typescript-eslint/member-ordering`'s private-instance-method group (including
 * arrow/function class fields), so the two rules never conflict.
 */
export declare const classHandlersLast: TypedRule<'handlersLast'>;
