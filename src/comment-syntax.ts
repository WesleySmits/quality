import type { AST, SourceCode } from 'eslint';

type ParsedComment = ReturnType<SourceCode['getAllComments']>[number];

export type SourceComment = ParsedComment & { loc: AST.SourceLocation };
export type CommentGroup = [SourceComment, ...SourceComment[]];

const standaloneJsdoc =
  /(?:^|\s)@(?:file(?:overview)?|module|packageDocumentation|typedef|callback|import|type|jsxImportSource)\b/u;
const documentedMembers = new Set([
  'MethodDefinition',
  'PropertyDefinition',
  'Property',
  'AccessorProperty',
  'TSAbstractMethodDefinition',
  'TSAbstractPropertyDefinition',
  'TSEnumMember',
]);
const directives = [
  /^(?:(?:oxlint|eslint)-(?:disable|enable)\b|(?:eslint|global|globals|exported)\s)/u,
  /^(?:@ts-(?:expect-error|ignore|check|nocheck)\b|\/?\s*<reference\s|@(?:jsx|jsxFrag|jsxImportSource|jsxRuntime)\b)/u,
  /^(?:prettier-ignore\b|biome-ignore\b|#(?:end)?region\b|@vitest-environment(?:-options)?\s)/u,
  /^(?:c8|v8|istanbul|node:coverage) (?:ignore|disable|enable)\b/u,
  /^(?:[#@]__(?:PURE|NO_SIDE_EFFECTS)__\b|[#@]\s*source(?:Mapping)?URL=|@vite-ignore\b)/u,
  /^webpack(?:ChunkName|Mode|Prefetch|Preload|Ignore|Include|Exclude|Exports|FetchPriority)\s*:/u,
];

/** Keep declaration docs and standalone tags. A JSDoc delimiter alone cannot turn a step into an API. */
export function isDocumentation(comment: SourceComment, source: SourceCode): boolean {
  if (comment.type !== 'Block' || !comment.value.startsWith('*')) {
    return false;
  }

  if (standaloneJsdoc.test(comment.value)) {
    return true;
  }

  const next = source.getTokenAfter(comment);
  if (!next || next.value === '}') {
    return false;
  }

  const start = next.range[0];
  const node = source.getNodeByRangeIndex(start);
  if (!node) {
    return true;
  }

  const subjects = [node, ...source.getAncestors(node)];

  return subjects.some((subject) => subject.range?.[0] === start && isDocumentationTarget(subject));
}

/** Consecutive standalone line comments at one indentation read as one comment. */
export function commentGroups(source: SourceCode): CommentGroup[] {
  const groups: CommentGroup[] = [];
  for (const comment of source.getAllComments().filter(isSourceComment)) {
    const text = comment.value.trimStart();
    if (directives.some((pattern) => pattern.test(text))) {
      continue;
    }

    const group = groups.at(-1);
    if (group && continuesGroup(comment, group.at(-1), source.lines)) {
      group.push(comment);
    } else {
      groups.push([comment]);
    }
  }

  return groups;
}

export function isStandalone(comment: SourceComment, sourceLines: readonly string[]): boolean {
  const { line, column } = comment.loc.start;

  return !sourceLines[line - 1]?.slice(0, column).trim();
}

function isSourceComment(comment: ParsedComment | { type: 'Shebang' }): comment is SourceComment {
  return comment.type !== 'Shebang' && Boolean(comment.loc);
}

function isDocumentationTarget(node: ReturnType<SourceCode['getAncestors']>[number]): boolean {
  if (node.type !== 'ExpressionStatement' || node.expression.type !== 'AssignmentExpression') {
    return node.type.endsWith('Declaration') || node.type.endsWith('Signature') || documentedMembers.has(node.type);
  }

  const { operator, right } = node.expression;

  return operator === '=' && (right.type === 'FunctionExpression' || right.type === 'ArrowFunctionExpression');
}

function continuesGroup(
  comment: SourceComment,
  previous: SourceComment | undefined,
  sourceLines: readonly string[],
): boolean {
  return (
    comment.type === 'Line' &&
    previous?.type === 'Line' &&
    previous.loc.end.line + 1 === comment.loc.start.line &&
    previous.loc.start.column === comment.loc.start.column &&
    isStandalone(previous, sourceLines) &&
    isStandalone(comment, sourceLines)
  );
}
