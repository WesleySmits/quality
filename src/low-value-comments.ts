import type { AST, SourceCode } from 'eslint';

import type { TypedRule } from './rule.types.ts';

type Comment = ReturnType<SourceCode['getAllComments']>[number] & { loc: AST.SourceLocation };
type Group = [Comment, ...Comment[]];
type Problem =
  | 'bareIssue'
  | 'commentedCode'
  | 'divider'
  | 'emptyTag'
  | 'jsdocType'
  | 'longComment'
  | 'restatement'
  | 'testStep'
  | 'untrackedTask';

const typeScriptFile = /\.(?:[cm]?ts|tsx)$/u;
const directive =
  /^(?:(?:oxlint|eslint)-(?:disable|enable)\b|(?:eslint|global|globals|exported)\s|@ts-(?:expect-error|ignore|check|nocheck)\b|prettier-ignore\b|biome-ignore\b|(?:c8|istanbul) ignore\b|#(?:end)?region\b|\/?\s*<reference\s)/u;
const divider = /^(?:([-*=#~_/+])\1{2,}(?:\s.*)?|.*\s([-*=#~_/+])\2{2,})$/u;
const testStep = /^(?:arrange|act|assert|given|when|then)\s*[:.]?$/iu;
const taskMarker = /^(?:TODO|FIXME|XXX|HACK)\b|\b(?:TODO|FIXME|XXX|HACK)(?:\([^)]*\))?\s*:/u;
const testMarker = /^(?:regression|quarantine):/iu;
const issueLink = /(?:^|[^\w&#-]|[\w.-]+\/[\w.-]+)#[1-9]\d*\b(?!-)/u;
const linkContinuation =
  /^(?:(?:see|follow|tracked (?:by|in))\s+)?(?:(?:[\w.-]+\/[\w.-]+)?#[1-9]\d*\b(?!-)|https?:\/\/[^\s<>`]+)/iu;
// Six or more digits read as a hex colour such as #767676, not an issue number.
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
const maxLines = 4;

function contentLines(comment: Comment): string[] {
  return comment.value.split('\n').map((line) => {
    const content = line.trim();

    return comment.type === 'Block' ? content.replace(/^\*(?:\s+|$)/u, '').trim() : content;
  });
}

function isStandalone(comment: Comment, sourceLines: readonly string[]): boolean {
  const { line, column } = comment.loc.start;

  return !sourceLines[line - 1]?.slice(0, column).trim();
}

function continuesGroup(comment: Comment, previous: Comment | undefined, sourceLines: readonly string[]): boolean {
  return (
    comment.type === 'Line' &&
    previous?.type === 'Line' &&
    previous.loc.end.line + 1 === comment.loc.start.line &&
    previous.loc.start.column === comment.loc.start.column &&
    isStandalone(previous, sourceLines) &&
    isStandalone(comment, sourceLines)
  );
}

/** Consecutive standalone line comments at one indentation read as one comment. */
function commentGroups(comments: readonly Comment[], sourceLines: readonly string[]): Group[] {
  const groups: Group[] = [];
  for (const comment of comments) {
    if (directive.test(comment.value.trimStart())) {
      continue;
    }

    const group = groups.at(-1);
    if (group && continuesGroup(comment, group.at(-1), sourceLines)) {
      group.push(comment);
    } else {
      groups.push([comment]);
    }
  }

  return groups;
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

function restatesDeclaration(comment: Comment, lines: readonly string[], sourceLines: readonly string[]): boolean {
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

function groupProblem(group: Group, sourceLines: readonly string[], isTypeScript: boolean): Problem | undefined {
  const [first] = group;
  const rawLines = group.flatMap(contentLines);
  const lines = rawLines.filter(Boolean);
  if (lines.length === 0 || lines.some((line) => license.test(line))) {
    return undefined;
  }

  const isJsdoc = first.type === 'Block' && first.value.startsWith('*');
  const problem = contentProblem(rawLines, isJsdoc, isTypeScript);
  if (problem) {
    return problem;
  }

  // JavaScript has no other place for parameter types, so its JSDoc may run longer.
  if (lines.length > maxLines && (!isJsdoc || isTypeScript)) {
    return 'longComment';
  }

  return restatesDeclaration(group.at(-1) ?? first, lines, sourceLines) ? 'restatement' : undefined;
}

/**
 * Comments may only carry what the code cannot: contracts, decisions and non-obvious usage. The patterns
 * screen out the shapes that never do, such as dividers, commented-out code and names spelled out in prose.
 */
export const noLowValueComments: TypedRule<Problem> = {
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
      restatement:
        'Delete the comment: it repeats the name. If the name is not enough, rename or extract until the code explains itself.',
      longComment:
        'Cut this to four lines that state the contract, decision or non-obvious usage. Move the rest into names, tests or docs.',
    },
    schema: [],
  },
  create(context) {
    const { sourceCode } = context;
    const isTypeScript = typeScriptFile.test(context.filename);
    const comments = sourceCode
      .getAllComments()
      .filter((comment): comment is Comment => comment.loc !== null && comment.loc !== undefined);

    return {
      Program() {
        for (const group of commentGroups(comments, sourceCode.lines)) {
          const messageId = groupProblem(group, sourceCode.lines, isTypeScript);
          if (messageId) {
            context.report({ loc: group[0].loc, messageId });
          }
        }
      },
    };
  },
};
