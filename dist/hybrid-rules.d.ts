/** Rules that need typed parser services, which Oxlint JS plugins lack. The original ESLint runs them. */
export declare const eslintRules: readonly ["@eslint-react/no-leaked-conditional-rendering", "@eslint-react/no-unused-props"];
/**
 * Rules Oxlint runs natively under their ESLint name, by ESLint namespace. Native rules reject unknown
 * options when Oxlint loads the config. A rule whose native options or defaults differ stays in `jsRules`.
 */
export declare const nativeRules: Partial<Record<string, readonly string[]>>;
/**
 * Original JS rules that Oxlint loads as JS plugins from `url`, resolved from this package. Namespaces
 * Oxlint implements natively need an alias, and directives name these rules by alias, such as
 * `core-js/no-restricted-syntax`.
 */
export declare const jsRules: Partial<Record<string, {
    url: string;
    alias?: string;
    rules: 'all' | readonly string[];
}>>;
