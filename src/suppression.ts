import type { Linter } from 'eslint';
import type { SourceCode } from 'eslint';

import type { TypedRule } from './rule.types.ts';

// Words that defer the work or only restate the mechanism. A reason names the constraint instead.
const deferrals = 'todo|fixme|hack|xxx|wip|later|temp|temporary';
const mechanical = [
  'a|an|the|this|that|it|is|not|no|for|to|of|here|now|see|above|below|because|reason',
  'disabled?|ignored?|suppress(?:ed)?|silence|lint|linter|eslint|tsc?|typescript|types?|rules?|errors?|warnings?|checks?|fix(?:es)?',
  'needed|required|necessary|intentional(?:ly)?|ok|okay|fine|safe|works|false|positive',
].join('|');

/**
 * A concrete reason has at least three words, no deferral marker and at least one word beyond the
 * mechanism. `ban-ts-comment` compiles the source without flags, so this pattern has none either and
 * ignores case with inline modifiers. It screens out placeholders; it cannot judge whether a reason is true.
 */
export const reasonPattern = new RegExp(
  String.raw`^(?![\s\S]*\b(?i:${deferrals})\b)(?!(?:\W*\b(?i:${mechanical})\b)*\W*$)(?:\W*\b\w+\b){3}`,
);

// Directives that disable or reconfigure a rule, in ESLint's and Oxlint's dialects. Every inline `eslint` rule
// config counts, even one that enables or strengthens a rule: options can weaken a rule at "error", so the
// severity alone cannot tell. `*-enable`, `global` and `exported` change no rule settings.
const overriding = new Set([
  'eslint',
  ...['eslint', 'oxlint'].flatMap((tool) => [`${tool}-disable`, `${tool}-disable-line`, `${tool}-disable-next-line`]),
]);

/** Mirrors ESLint's split: the reason follows the first ` -- `.
 */
function parseDirective(text: string): { label: string; blanket: boolean; reason: string } {
  const divider = /\s-{2,}\s/u.exec(text);
  const directive = (divider ? text.slice(0, divider.index) : text).trim();
  const [label = ''] = directive.split(/\s/u, 1);

  return {
    label,
    blanket: directive === label,
    reason: divider ? text.slice(divider.index + divider[0].length).trim() : '',
  };
}

function overrideDirective(
  comment: ReturnType<SourceCode['getAllComments']>[number] | { type: 'Shebang'; value: string },
): ReturnType<typeof parseDirective> | undefined {
  // SourceCode includes shebangs at runtime although its comment type omits them.
  if (comment.type === 'Shebang') {
    return undefined;
  }

  const directive = parseDirective(comment.value);
  // In line comments ESLint recognises only disable-line/disable-next-line; Oxlint also reads a line
  // `oxlint-disable` as disabling its rules to the end of the file.
  if (
    !overriding.has(directive.label) ||
    (comment.type === 'Line' &&
      !/^(?:eslint-disable-(?:next-)?line|oxlint-disable(?:-next-line|-line)?)$/u.test(directive.label))
  ) {
    return undefined;
  }

  return directive;
}

/**
 * Requires every ESLint or Oxlint disable directive and inline rule config to name its rules and explain why it
 * is necessary.
 * A directive that covers its own comment and this rule hides its own report; see docs/suppressions.md.
 */
export const explainedSuppression: TypedRule<'blanket' | 'reason'> = {
  meta: {
    type: 'problem',
    docs: { description: 'Require named rules and a concrete reason on every inline lint rule override' },
    messages: {
      blanket: 'Name the rules this directive disables. A blanket directive hides every rule, this one included.',
      reason:
        'Explain after " -- " why this exception is necessary, naming the constraint. A TODO or "ignore lint" is not a reason.',
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          const directive = overrideDirective(comment);
          if (!directive || !comment.loc) {
            continue;
          }

          const { blanket, reason } = directive;
          if (blanket || !reasonPattern.test(reason)) {
            context.report({ loc: comment.loc, messageId: blanket ? 'blanket' : 'reason' });
          }
        }
      },
    };
  },
};

/** The ESLint and TypeScript suppression policy. `@ts-ignore` and a leading `@ts-nocheck` stay banned. */
export const suppressionRules = {
  'wesley/explained-suppression': 'error',
  '@typescript-eslint/ban-ts-comment': [
    'error',
    { minimumDescriptionLength: 10, 'ts-expect-error': { descriptionFormat: reasonPattern.source } },
  ],
} satisfies Linter.RulesRecord;
