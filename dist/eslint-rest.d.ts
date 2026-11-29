import type { Linter } from 'eslint';
/**
 * The ESLint half of the hybrid lint: only the `eslintRules` that need typed parser services, with the
 * parser, parser options and React settings that `defineConfig` gives them. It loads no other plugin. It
 * lints every file the full config lints, so an unused `eslint-disable` directive fails anywhere.
 */
export declare function defineRestConfig({ tsconfigRootDir }: {
    tsconfigRootDir: string;
}): Linter.Config[];
