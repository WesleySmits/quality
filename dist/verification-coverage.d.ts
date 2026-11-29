import { type FeatureMapReader, normalizeFeaturesDir } from './verification-markdown.ts';
export { type FeatureMapReader, normalizeFeaturesDir };
export interface PullRequestSummary {
    readonly body?: string | null | undefined;
    readonly head: {
        readonly sha: string;
    };
    readonly base?: {
        readonly sha: string;
    } | undefined;
}
export interface VerificationDeclaration {
    readonly flowImpact: 'new' | 'changed' | 'none';
    readonly recipes: string;
    readonly result: string;
    readonly evidence: string;
    readonly verifiedCommit: string;
    readonly reason: string;
}
export declare const fullCommitShaPattern: RegExp;
/** Parse and validate the `## Verification coverage` block from a PR description. */
export declare function parseVerificationDeclaration(body: string | null | undefined): VerificationDeclaration;
/** Validate that `<featuresDir>/README.md` indexes every `*.md` recipe 1-to-1 and each has its 4 sections. */
export declare function validateFeatureMap(root: string, featuresDir: string, customReader?: FeatureMapReader): Set<string>;
/** Validate a PR's verification declaration against the repository's feature map and changed files. */
export declare function validateVerificationCoverage(input: {
    readonly root: string;
    readonly featuresDir: string;
    readonly pr: PullRequestSummary;
    readonly changedFiles: ReadonlySet<string>;
    readonly reader?: FeatureMapReader | undefined;
}): string;
