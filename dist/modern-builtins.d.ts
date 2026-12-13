import type { TypedRule } from './rule.types.ts';
/** Copy-then-mutate sorting and reversing, which ES2023's change-array-by-copy methods replace. */
export declare const preferArrayCopyMethods: TypedRule<'copyMethod'>;
/**
 * Spreading bytes into `String.fromCharCode` overflows the call stack on large inputs and decodes each
 * byte as Latin-1. `btoa(String.fromCharCode(...bytes))` is a binary string, not text, so it is exempt.
 */
export declare const preferTextDecoder: TypedRule<'spreadDecode'>;
