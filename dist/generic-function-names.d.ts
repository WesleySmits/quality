import type { TypedRule } from './rule.types.ts';
/** Check declarations only. Calls, callback parameters and contract members keep their API names. */
export declare const noGenericFunctionNames: TypedRule<'genericName'>;
