/** Rules that need typed parser services, which Oxlint JS plugins lack. The original ESLint runs them. */
export declare const eslintRules: readonly ["@eslint-react/no-leaked-conditional-rendering", "@eslint-react/no-unused-props"];
/**
 * Rules Oxlint runs natively under their ESLint name, by ESLint namespace. Native rules reject unknown
 * options when Oxlint loads the config. A rule whose native options or defaults differ stays in `jsRules`.
 */
export declare const nativeRules: Partial<Record<string, readonly string[]>>;
/**
 * Load the original JS rules to preserve errorClassNames, includeRoles, TypeScript underscore
 * bindings and lookahead in suppression reasons. Use aliases such as `core-js/no-restricted-syntax`
 * in directives when Oxlint owns the original namespace. URLs resolve from this package.
 */
export declare const jsRules: Partial<Record<string, {
    url: string;
    alias?: string;
    rules: 'all' | readonly string[];
}>>;
