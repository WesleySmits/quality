import type { TypedRule } from './rule.types.ts';
/** Copy-then-mutate sorting and reversing, which ES2023's change-array-by-copy methods replace. */
export declare const preferArrayCopyMethods: TypedRule<'copyMethod'>;
/** Limit argument counts without assuming that code units are encoded bytes. */
export declare const preferTextDecoder: TypedRule<'spreadDecode'>;
