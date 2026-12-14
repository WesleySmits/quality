import type { TSESTree } from '@typescript-eslint/utils';
import type { TypedRule } from './rule.types.ts';
/**
 * The expression inside any TypeScript type wrappers.
 */
export declare function unwrap(node: TSESTree.Node | null): TSESTree.Node | null;
/**
 * A file with a class holds only that class, named after it: `AuthError.ts`
 * for `class AuthError`. Types and constants may sit beside it; helper
 * functions become methods. `max-classes-per-file` allows one class.
 */
export declare const classFile: TypedRule<'filename' | 'uppercase' | 'anonymous' | 'function'>;
