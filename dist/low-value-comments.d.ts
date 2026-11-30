import type { TypedRule } from './rule.types.ts';
type Problem = 'bareIssue' | 'commentedCode' | 'divider' | 'emptyTag' | 'jsdocType' | 'longComment' | 'restatement' | 'testStep' | 'untrackedTask';
/**
 * Comments may only carry what the code cannot: contracts, decisions and non-obvious usage. The patterns
 * screen out the shapes that never do, such as dividers, commented-out code and names spelled out in prose.
 */
export declare const noLowValueComments: TypedRule<Problem>;
export {};
