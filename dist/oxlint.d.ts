import type { OxlintConfig } from 'oxlint';
import type { ConfigOptions } from './eslint.ts';
/**
 * Translates the ESLint flat config into an Oxlint config: one override per config object, in the same order
 * and with the same globs, so new files get the rules of their path. `eslintRules` stay with ESLint. ESLint
 * keeps earlier options on a severity-only entry and Oxlint drops them, so such an entry fails instead.
 */
export declare function defineOxlintConfig(options: ConfigOptions): OxlintConfig;
