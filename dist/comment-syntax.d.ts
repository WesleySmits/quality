import type { AST, SourceCode } from 'eslint';
type ParsedComment = ReturnType<SourceCode['getAllComments']>[number];
export type SourceComment = ParsedComment & {
    loc: AST.SourceLocation;
};
export type CommentGroup = [SourceComment, ...SourceComment[]];
/** Keep declaration docs and standalone tags. A JSDoc delimiter alone cannot turn a step into an API. */
export declare function isDocumentation(comment: SourceComment, source: SourceCode): boolean;
/** Consecutive standalone line comments at one indentation read as one comment. */
export declare function commentGroups(source: SourceCode): CommentGroup[];
export declare function isStandalone(comment: SourceComment, sourceLines: readonly string[]): boolean;
export {};
