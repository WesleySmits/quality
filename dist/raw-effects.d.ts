import type { TypedRule } from './rule.types.ts';
/**
 * Components and hooks reach side effects only through the tested primitives in `@wesley/quality/react`,
 * which own setup, cleanup and the latest callback. Everything else is derived during render or runs in
 * an event handler, a route loader or the query layer.
 */
export declare const noRawEffects: TypedRule<'rawEffect'>;
