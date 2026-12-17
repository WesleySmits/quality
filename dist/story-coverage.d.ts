/**
 * Check-only story coverage for the Atomic Design layers under `componentsDir`.
 * A primary component is covered when a `.stories.tsx` file in its directory imports it,
 * so composite stories such as one file for several flat pages remain valid.
 * The components directory must exist. Individual layers are optional.
 */
export declare function findStoryCoverageProblems(componentsDir: string): Promise<string[]>;
