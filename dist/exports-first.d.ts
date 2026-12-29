import type { TypedRule } from './rule.types.ts';
/**
 * In modules with top-level functions (and no class), exported functions and exported
 * arrow/function variables come before module-private helper functions.
 */
export declare const exportsFirst: TypedRule<'exportsFirst' | 'defaultExportFirst'>;
