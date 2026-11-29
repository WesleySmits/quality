import type { TypedRule } from './rule.types.ts';
/**
 * A concrete reason has at least three words, no deferral marker and at least one word beyond the
 * mechanism. `ban-ts-comment` compiles the source without flags, so this pattern has none either and
 * ignores case with inline modifiers. It screens out placeholders; it cannot judge whether a reason is true.
 */
export declare const reasonPattern: RegExp;
/**
 * Requires every ESLint or Oxlint disable directive and inline rule config to name its rules and explain why it
 * is necessary.
 * A directive that covers its own comment and this rule hides its own report; see docs/suppressions.md.
 */
export declare const explainedSuppression: TypedRule<'blanket' | 'reason'>;
/** The ESLint and TypeScript suppression policy. `@ts-ignore` and a leading `@ts-nocheck` stay banned. */
export declare const suppressionRules: {
    'wesley/explained-suppression': "error";
    '@typescript-eslint/ban-ts-comment': ["error", {
        minimumDescriptionLength: number;
        'ts-expect-error': {
            descriptionFormat: string;
        };
    }];
};
