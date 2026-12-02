import type { TypedRule } from './rule.types.ts';
/** Flags only the deferred pattern: an executor that hands `resolve` or `reject` to an outer binding. */
export declare const preferPromiseWithResolvers: TypedRule<'deferred'>;
/** Flags an AbortController whose only abort is one uncancellable timer and whose only other use is `.signal`. */
export declare const preferAbortSignalTimeout: TypedRule<'timeoutOnly'>;
