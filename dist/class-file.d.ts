import type { TypedRule } from './rule.types.ts';
/**
 * A file with a class holds only that class, named after it: `AuthError.ts`
 * for `class AuthError`. Types and constants may sit beside it; helper
 * functions become methods. `max-classes-per-file` allows one class.
 */
export declare const classFile: TypedRule<'filename' | 'uppercase' | 'anonymous' | 'function'>;
