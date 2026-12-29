import type { SourceCode } from 'eslint';

import {
  type CommentGroup,
  commentGroups,
  isDocumentation,
  isStandalone,
  type SourceComment,
} from './comment-syntax.ts';
import type { TypedRule } from './rule.types.ts';

interface CommentPolicy {
  isTypeScript: boolean;
  allowOrdinaryComments: boolean;
  allowedPrefixes: readonly string[];
}

type Problem =
  | 'bareIssue'
  | 'commentedCode'
  | 'divider'
  | 'emptyTag'
  | 'jsdocType'
  | 'longComment'
  | 'ordinaryComment'
  | 'restatement'
  | 'testStep'
  | 'untrackedTask';

const typeScriptFile = /\.(?:[cm]?ts|tsx)$/u;
const divider = /^(?:([-*=#~_/+])\1{2,}(?:\s.*)?|.*\s([-*=#~_/+])\2{2,})$/u;
const testStep = /^(?:arrange|act|assert|given|when|then)\s*[:.]?$/iu;
const taskMarker = /^(?:TODO|FIXME|XXX|HACK)\b|\b(?:TODO|FIXME|XXX|HACK)(?:\([^)]*\))?\s*:/u;
const testMarker = /^(?:regression|quarantine):/iu;
const issueLink = /(?:^|[^\w&#-]|[\w.-]+\/[\w.-]+)#[1-9]\d*\b(?!-)/u;
const linkContinuation =
  /^(?:(?:see|follow|tracked (?:by|in))\s+)?(?:(?:[\w.-]+\/[\w.-]+)?#[1-9]\d*\b(?!-)|https?:\/\/[^\s<>`]+)/iu;
const bareIssue = /(?<![\w/&#-])#[1-9]\d{0,4}\b(?!-)/u;
const url = /https?:\/\/[^\s<>`]+/giu;
const codeSpan = /`[^`]*`/gu;
const license = /^(?:!|@license\b|copyright\b|SPDX-License-Identifier:)/iu;
const typedTag = /^@(?:param|arg(?:ument)?|returns?|satisfies|type|typedef)\s*\{/u;
const emptyTag = /^@(?:(?:param|arg(?:ument)?)(?:\s+(?:\[[^\]]+\]|[\w$.]+))?|returns?)\s*-?$/u;
const codeLine =
  /^(?:(?:export\s+)?(?:const|let|var)\s+[\w${}[\], ]+(?::[^=]+)?\s*=|import\s+(?:["']|.+\sfrom\s+["'])|(?:if|for|while|switch|function\s+[\w$]+)\s*\(.*\)\s*\{$|\}(?:\s*else\s*\{)?$|(?:(?:await\s+|return\s+)?[\w$.]+\(.*\)|[\w$.[\]]+\s*=\s*.+|(?:return|throw)\s+.+);$)/u;
const declaration =
  /^\s*(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(?:const|let|var|function\*?|class|interface|type|enum)\s+([\w$]+)/u;
const filler = /\b(?:a|an|the|of|for|to|in|on|is|are|this|it)\b/gu;

function contentLines(comment: SourceComment): string[] {
  return comment.value.split('\n').map((line) => {
    const content = line.trim();

    return comment.type === 'Block' ? content.replace(/^\*(?:\s+|$)/u, '').trim() : content;
  });
}

function hasTaskLink(line: string): boolean {
  return issueLink.test(line) || line.replace(url, '') !== line;
}

function issueProblem(line: string, previous: string, next: string): Problem | undefined {
  const prose = taskMarker.test(previous) && !hasTaskLink(previous) ? line.replace(linkContinuation, '') : line;
  if (prose === line && taskMarker.test(line)) {
    return hasTaskLink(line) || linkContinuation.test(next) ? undefined : 'untrackedTask';
  }

  return !testMarker.test(prose) && bareIssue.test(prose.replace(url, '')) ? 'bareIssue' : undefined;
}

function issueReferenceProblem(lines: readonly string[]): Problem | undefined {
  const text = lines.map((line) => line.replace(codeSpan, ''));

  return text.map((line, index) => issueProblem(line, text[index - 1] ?? '', text[index + 1] ?? '')).find(Boolean);
}

function jsdocProblem(lines: readonly string[], isTypeScript: boolean): Problem | undefined {
  if (isTypeScript && lines.some((line) => typedTag.test(line))) {
    return 'jsdocType';
  }

  return lines.some((line, index) => emptyTag.test(line) && /^@|^$/u.test(lines[index + 1] ?? ''))
    ? 'emptyTag'
    : undefined;
}

function nameWords(text: string): string {
  return (
    text
      .replace(/([a-z\d])([A-Z])/gu, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/gu, '$1 $2')
      .toLowerCase()
      .replace(filler, '')
      .match(/[a-z\d]+/gu)
      ?.join(' ') ?? ''
  );
}

function restatesDeclaration(
  comment: SourceComment,
  lines: readonly string[],
  sourceLines: readonly string[],
): boolean {
  if (!isStandalone(comment, sourceLines) || lines.some((line) => line.startsWith('@'))) {
    return false;
  }

  const name = declaration.exec(sourceLines[comment.loc.end.line] ?? '')?.[1];
  const words = nameWords(lines.join(' '));

  return name !== undefined && words !== '' && words === nameWords(name);
}

function contentProblem(rawLines: readonly string[], isJsdoc: boolean, isTypeScript: boolean): Problem | undefined {
  const lines = rawLines.filter(Boolean);
  const issue = issueReferenceProblem(rawLines);
  if (issue) {
    return issue;
  }

  if (lines.some((line) => divider.test(line))) {
    return 'divider';
  }

  if (lines.some((line) => testStep.test(line))) {
    return 'testStep';
  }

  if (isJsdoc) {
    return jsdocProblem(lines, isTypeScript);
  }

  return lines.some((line) => codeLine.test(line)) ? 'commentedCode' : undefined;
}

function exceedsCommentLimit(lines: readonly string[], isJsdoc: boolean, isTypeScript: boolean): boolean {
  return lines.length > 4 && (!isJsdoc || isTypeScript);
}

function permitsProse(lines: readonly string[], { allowOrdinaryComments, allowedPrefixes }: CommentPolicy): boolean {
  return allowOrdinaryComments || allowedPrefixes.some((prefix) => lines[0]?.startsWith(prefix));
}

function groupProblem(group: CommentGroup, source: SourceCode, policy: CommentPolicy): Problem | undefined {
  const [first] = group;
  const rawLines = group.flatMap(contentLines);
  const lines = rawLines.filter(Boolean);
  if (lines.length === 0 || lines.some((line) => license.test(line))) {
    return undefined;
  }

  const isJsdoc = first.type === 'Block' && first.value.startsWith('*');
  const problem = contentProblem(rawLines, isJsdoc, policy.isTypeScript);
  if (problem) {
    return problem;
  }

  if (exceedsCommentLimit(lines, isJsdoc, policy.isTypeScript)) {
    return 'longComment';
  }

  if (restatesDeclaration(group.at(-1) ?? first, lines, source.lines)) {
    return 'restatement';
  }

  return permitsProse(lines, policy) || isDocumentation(first, source) ? undefined : 'ordinaryComment';
}

/** Source presets require intent in code and reserve JSDoc for contracts and usage. */
export const noLowValueComments: TypedRule<
  Problem,
  [{ allowOrdinaryComments?: boolean; allowedPrefixes?: string[] }?]
> = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Keep comments to contracts, decisions and non-obvious usage the code cannot express' },
    messages: {
      divider: 'Delete the section divider. If the file needs sections, split it into modules.',
      testStep: 'Delete the test-step label. The test name and blank lines already show the structure.',
      untrackedTask: 'Link the issue that tracks this task, or do the work now and delete the marker.',
      bareIssue: 'Keep the reason in words and drop the bare issue number. Git and the PR already link it.',
      jsdocType: 'Delete the JSDoc type. TypeScript already declares it.',
      emptyTag: 'Describe the contract this JSDoc tag documents, or delete the tag.',
      commentedCode: 'Delete the commented-out code. Git keeps the history.',
      restatement: 'This comment repeats the name. Delete it and make the name more specific if needed.',
      longComment: 'Move implementation detail into names or tests. Keep contract documentation to four content lines.',
      ordinaryComment:
        'Express this explanation in names and business logic. Keep JSDoc only when a contract or function description needs it.',
    },
    schema: [
      {
        type: 'object',
        properties: {
          allowOrdinaryComments: { type: 'boolean' },
          allowedPrefixes: { type: 'array', items: { type: 'string', minLength: 1 } },
        },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const { sourceCode } = context;
    const policy = {
      isTypeScript: typeScriptFile.test(context.filename),
      allowOrdinaryComments: context.options[0]?.allowOrdinaryComments ?? true,
      allowedPrefixes: context.options[0]?.allowedPrefixes ?? [],
    };

    return {
      Program() {
        for (const group of commentGroups(sourceCode)) {
          const messageId = groupProblem(group, sourceCode, policy);
          if (messageId) {
            context.report({ loc: group[0].loc, messageId });
          }
        }
      },
    };
  },
};
