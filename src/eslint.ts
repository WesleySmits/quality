import eslintReact from '@eslint-react/eslint-plugin';
import js from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import router from '@tanstack/eslint-plugin-router';
import type { Linter } from 'eslint';
import prettier from 'eslint-config-prettier/flat';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import perfectionist from 'eslint-plugin-perfectionist';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig as eslintConfig } from 'eslint/config';
import globals from 'globals';
import { createRequire } from 'node:module';
import path from 'node:path';
import tseslint from 'typescript-eslint';

import wesley from './custom-rules-plugin.ts';
import {
  classRules,
  ignoredPaths,
  layoutRules,
  productionImportPatterns,
  semanticRules,
  sourceRules,
  testFiles,
  uiImportPatterns,
  uiImportSyntax,
} from './rules.ts';
import { suppressionRules } from './suppression.ts';
import { testPolicyFiles, timeoutPolicyFiles } from './test-policy.ts';

function readReactVersion(tsconfigRootDir: string): string | undefined {
  try {
    const reactPackage: unknown = createRequire(path.join(tsconfigRootDir, 'package.json'))('react/package.json');
    if (
      reactPackage &&
      typeof reactPackage === 'object' &&
      'version' in reactPackage &&
      typeof reactPackage.version === 'string'
    ) {
      return reactPackage.version;
    }
  } catch {
    // Non-React packages can still use @wesley/quality without react installed.
  }

  return undefined;
}

export interface ConfigOptions {
  tsconfigRootDir: string;
  react?: boolean;
  tanstackRouter?: boolean;
}

/** Legacy ESLint consumers keep the combined preset unless they explicitly select modules. */
export function defineConfig({
  tsconfigRootDir,
  react: withReact = true,
  tanstackRouter = true,
}: ConfigOptions): Linter.Config[] {
  const version = readReactVersion(tsconfigRootDir);
  const reactSettings = version ? { settings: { react: { version } } } : {};
  const reactRules = Object.fromEntries(
    Object.keys(eslintReact.configs['strict-type-checked'].rules ?? {}).map((rule) => [rule, 'error' as const]),
  );

  return eslintConfig(
    { ignores: ignoredPaths },
    js.configs.recommended,
    tseslint.configs.strictTypeChecked,
    tseslint.configs.stylisticTypeChecked,
    {
      languageOptions: {
        parserOptions: { projectService: true, tsconfigRootDir },
        globals: globals.browser,
      },
      linterOptions: { reportUnusedDisableDirectives: 'error' },
      plugins: {
        perfectionist,
        '@stylistic': stylistic,
        wesley,
      },
      rules: {
        ...sourceRules,
        // See docs/suppressions.md for the directive forms covered and the audit that catches self-hiding ones.
        ...suppressionRules,
        // ES2023+ built-ins replace these hand-rolled idioms; each rule flags only the unambiguous form.
        'wesley/prefer-abort-signal-timeout': 'error',
        'wesley/prefer-array-copy-methods': 'error',
        'wesley/prefer-promise-with-resolvers': 'error',
        'wesley/prefer-text-decoder': 'error',
        'perfectionist/sort-imports': [
          'error',
          {
            tsconfig: { rootDir: tsconfigRootDir },
            newlinesBetween: 1,
            groups: [['builtin', 'external'], ['internal'], ['parent', 'sibling', 'index'], 'style', 'unknown'],
          },
        ],
        'perfectionist/sort-named-imports': 'error',
      },
    },
    ...(withReact
      ? eslintConfig(
          { files: ['**/*.{jsx,tsx}'], ...eslintReact.configs['strict-type-checked'], rules: reactRules },
          {
            files: ['**/*.{jsx,tsx}'],
            extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
          },
          {
            files: ['**/*.{jsx,tsx}'],
            // TanStack Router's Link and the Link atom both render an anchor.
            settings: { 'jsx-a11y': { components: { Link: 'a' } } },
            rules: semanticRules,
          },
          {
            files: ['**/*.{jsx,tsx}'],
            ignores: ['src/routes/**', ...testFiles],
            plugins: { react },
            ...reactSettings,
            rules: { 'react/no-multi-comp': ['error', { ignoreStateless: false }] },
          },
          {
            files: ['src/components/**/*.{jsx,tsx}'],
            ignores: ['src/components/foundations/**', ...testFiles],
            plugins: { react },
            ...reactSettings,
            rules: {
              'react/jsx-no-literals': [
                'error',
                { noStrings: true, ignoreProps: true, allowedStrings: ['✓', '×', '*'] },
              ],
            },
          },
          {
            // Keep presentation components free of ad-hoc timers; dedicated `use*.ts(x)` hooks are exempt.
            files: ['src/components/**/*.{jsx,tsx}'],
            ignores: testFiles,
            rules: { 'wesley/no-component-imperative-timer': 'error' },
          },
          {
            // Side effects go through @wesley/quality/react. See README for the explained escape hatch.
            files: ['**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}'],
            ignores: testFiles,
            rules: { 'wesley/no-raw-effects': 'error' },
          },
        )
      : []),
    ...(tanstackRouter
      ? eslintConfig({
          files: ['src/routes/**/*.{ts,tsx}'],
          extends: [router.configs['flat/recommended']],
          rules: { '@tanstack/router/create-route-property-order': 'error' },
        })
      : []),
    { files: ['**/*.{ts,tsx}'], rules: classRules },
    {
      files: ['**/*.ts'],
      ignores: ['**/*.d.ts', ...testFiles],
      rules: {
        '@typescript-eslint/explicit-function-return-type': [
          'error',
          { allowExpressions: true, allowTypedFunctionExpressions: true, allowHigherOrderFunctions: true },
        ],
      },
    },
    { files: ['src/**/*.{ts,tsx}'], ignores: ['**/*.d.ts', ...testFiles], rules: { 'wesley/class-file': 'error' } },
    { files: ['**/*.types.ts'], rules: { 'wesley/type-file': 'error' } },
    ...(tanstackRouter
      ? eslintConfig({
          // Application code can use the router; presentation layers do not depend on it.
          files: ['src/**/*.tsx'],
          ignores: ['src/components/**', ...testFiles],
          rules: { 'wesley/internal-anchor': 'error' },
        })
      : []),
    {
      files: ['src/**/*.{ts,tsx}'],
      ignores: testFiles,
      rules: {
        'no-restricted-imports': ['error', { patterns: productionImportPatterns }],
      },
    },
    ...(withReact
      ? eslintConfig({
          // Rule options do not merge across config objects, so repeat the fixture and class restrictions.
          files: ['src/components/**/*.{ts,tsx}'],
          ignores: testFiles,
          rules: {
            'no-restricted-imports': ['error', { patterns: [...productionImportPatterns, ...uiImportPatterns] }],
            'no-restricted-syntax': [...classRules['no-restricted-syntax'], ...uiImportSyntax],
          },
        })
      : []),
    {
      files: testFiles,
      rules: {
        'max-lines': ['error', { max: 350, skipBlankLines: true, skipComments: true }],
        'max-lines-per-function': 'off',
        'max-classes-per-file': 'off',
      },
    },
    {
      files: ['**/*.{js,cjs,mjs}'],
      extends: [tseslint.configs.disableTypeChecked],
      languageOptions: { globals: globals.node },
    },
    { files: ['scripts/**'], rules: { 'no-console': 'off' } },
    { files: testFiles, rules: { 'max-params': ['error', 4] } },
    // See docs/test-policy.md for scope, allowed patterns and limitations.
    { files: testPolicyFiles, rules: { 'wesley/deterministic-tests': 'error' } },
    { files: timeoutPolicyFiles, rules: { 'wesley/no-test-timeout': 'error' } },
    {
      files: ['**/*.config.{js,mjs,ts}'],
      rules: { 'max-lines-per-function': 'off', 'max-lines': 'off' },
    },
    prettier,
    { rules: layoutRules },
  );
}
