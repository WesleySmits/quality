import type { OxlintConfig } from 'oxlint';
/**
 * Translates the ESLint flat config into an Oxlint config: one override per config object, in the same order
 * and with the same globs, so new files get the rules of their path. `eslintRules` stay with ESLint. ESLint
 * keeps earlier options on a severity-only entry and Oxlint drops them, so such an entry fails instead.
 */
export declare function defineOxlintConfig({ tsconfigRootDir }: {
    tsconfigRootDir: string;
}): OxlintConfig;
