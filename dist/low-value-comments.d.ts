import type { TypedRule } from './rule.types.ts';
type Problem = 'bareIssue' | 'commentedCode' | 'divider' | 'emptyTag' | 'jsdocType' | 'longComment' | 'ordinaryComment' | 'restatement' | 'testStep' | 'untrackedTask';
/** Source presets require intent in code and reserve JSDoc for contracts and usage. */
export declare const noLowValueComments: TypedRule<Problem, [
    {
        allowOrdinaryComments?: boolean;
        allowedPrefixes?: string[];
    }?
]>;
export {};
