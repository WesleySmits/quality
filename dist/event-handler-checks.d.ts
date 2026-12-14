import type { TSESTree } from '@typescript-eslint/utils';
export type ListenerProblem = 'inlineLogic' | 'inlineRemoval' | 'invalidName';
export interface ValidateOptions {
    allowWrapper: boolean;
    allowDomObject: boolean;
}
/** Matches `handle`, `handleClick`, `#handleKeyDown`, `handle_event`, while rejecting nouns like `handler`. */
export declare function isHandlerName(name: string): boolean;
export declare function unwrapExpression(node: TSESTree.Node | null): TSESTree.Node | null;
export declare function isNonCallableLiteral(node: TSESTree.Node): boolean;
export declare function validateListener(node: TSESTree.Node, options: ValidateOptions): ListenerProblem | undefined;
