import { meta, parseForESLint } from '@typescript-eslint/parser';
import type { Linter } from 'eslint';
import reactX from 'eslint-plugin-react-x';

import { eslintRules } from './hybrid-rules.ts';
import { ignoredPaths } from './rules.ts';

/**
 * The ESLint half of the hybrid lint: only the `eslintRules` that need typed parser services, with the
 * parser, parser options and React settings that `defineConfig` gives them. It loads no other plugin. It
 * lints every file the full config lints, so an unused `eslint-disable` directive fails anywhere.
 */
export function defineRestConfig({ tsconfigRootDir }: { tsconfigRootDir: string }): Linter.Config[] {
  const rules = Object.fromEntries(
    eslintRules.map((rule) => {
      const name = rule.slice('@eslint-react/'.length);
      const definition = reactX.rules?.[name];
      if (!definition) {
        throw new Error(`eslint-plugin-react-x has no ${name} rule.`);
      }

      return [name, definition];
    }),
  );

  return [
    { ignores: ignoredPaths },
    {
      files: ['**/*.{js,cjs,mjs,jsx,ts,tsx,mts,cts}'],
      languageOptions: { parser: { meta, parseForESLint } },
      linterOptions: { reportUnusedDisableDirectives: 'error' },
    },
    {
      files: ['**/*.{jsx,tsx}'],
      languageOptions: { parserOptions: { projectService: true, tsconfigRootDir, ecmaFeatures: { jsx: true } } },
      plugins: { '@eslint-react': { rules } },
      settings: reactX.configs['strict-type-checked'].settings ?? {},
      rules: Object.fromEntries(eslintRules.map((rule) => [rule, 'error'])),
    },
  ];
}
