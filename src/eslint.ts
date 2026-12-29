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
    Object.keys(eslintReact.configs['strict-type-checked'].rules ?? {})
      .filter(
        (rule) => rule !== '@eslint-react/no-unused-props' && rule !== '@eslint-react/no-leaked-conditional-rendering',
      )
      .map((rule) => [rule, 'error' as const]),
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
        ...suppressionRules,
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
    {
      files: ['**/src/**/*.{js,cjs,mjs,jsx,ts,tsx,mts,cts}'],
      rules: {
        'wesley/no-generic-function-names': 'error',
        'wesley/no-low-value-comments': ['error', { allowOrdinaryComments: false }],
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
            settings: { 'jsx-a11y': { components: { Link: 'a' } } },
            plugins: { react },
            rules: {
              ...semanticRules,
              'react/jsx-no-leaked-render': ['error', { validStrategies: ['coerce', 'ternary'] }],
            },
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
            files: ['src/components/**/*.{jsx,tsx}'],
            ignores: testFiles,
            rules: { 'wesley/no-component-imperative-timer': 'error' },
          },
          {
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
        'wesley/event-handler-method': 'off',
      },
    },
    {
      files: ['**/*.{js,cjs,mjs}'],
      extends: [tseslint.configs.disableTypeChecked],
      languageOptions: { globals: globals.node },
    },
    { files: ['scripts/**'], rules: { 'no-console': 'off' } },
    { files: testFiles, rules: { 'max-params': ['error', 4] } },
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
    return undefined;
  }

  return undefined;
}
