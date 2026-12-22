import type { Linter } from 'eslint';
export type OxlintPresetRules = Record<string, Linter.RuleEntry>;
export type OxlintPresetGlobals = Record<string, 'readonly' | 'writable' | 'off'>;
export interface OxlintPresetOverride {
    files: string[];
    excludeFiles?: string[];
    globals?: OxlintPresetGlobals;
    rules?: OxlintPresetRules;
}
/** Oxlint's config shape, declared here so projects on `bun lint` need no `oxlint` package for its types. */
export interface OxlintPreset {
    plugins?: ('typescript' | 'react' | 'jsx-a11y')[];
    jsPlugins?: {
        name: string;
        specifier: string;
    }[];
    categories?: Record<string, string>;
    options?: {
        typeAware: boolean;
        reportUnusedDisableDirectives: 'error';
        respectEslintDisableDirectives: boolean;
    };
    settings?: Record<string, unknown>;
    ignorePatterns?: string[];
    overrides?: OxlintPresetOverride[];
}
