import { ESLint, RuleTester } from 'eslint';
import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it, test } from 'node:test';
import tseslint from 'typescript-eslint';

import { defineConfig } from '../dist/eslint.js';
import { defineOxlintConfig } from '../dist/oxlint.js';
import { noRawEffects } from '../dist/raw-effects.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});
const filename = 'src/components/atoms/UserCard/UserCard.tsx';
const rawEffect = (name: string): { messageId: 'rawEffect'; data: { name: string } } => ({
  messageId: 'rawEffect',
  data: { name },
});

tester.run('no-raw-effects', noRawEffects, {
  valid: [
    {
      filename,
      code: 'import { useTimeout } from "@wesley/quality/react"; export function UserCard() { useTimeout(() => {}, 100); return <div />; }',
    },
    {
      filename,
      code: 'import { useState, useSyncExternalStore } from "react"; export function UserCard() { const [n] = useState(0); return <span>{n}</span>; }',
    },
    { filename, code: 'import { useEffect } from "preact/hooks"; useEffect(() => {});' },
    { filename, code: 'import type { useEffect } from "react"; type Effect = typeof useEffect;' },
    // Shadowed local bindings named useEffect or React must not false-positive.
    { filename, code: 'function useEffect(fn: () => void) { fn(); } useEffect(() => {});' },
    { filename, code: 'const React = { useLayoutEffect: (_fn: () => void) => {} }; React.useLayoutEffect(() => {});' },
    {
      filename,
      code: 'import React from "react"; { const React = { useEffect: (_fn: () => void) => {} }; var { useEffect: fx } = React; fx(() => {}); }',
    },
  ],
  invalid: [
    {
      filename,
      code: 'import { useEffect } from "react"; export function UserCard() { useEffect(() => {}, []); return <div />; }',
      errors: [rawEffect('useEffect')],
    },
    {
      filename,
      code: 'import { useLayoutEffect as measure } from "react"; export function UserCard() { measure(() => {}); return <div />; }',
      errors: [rawEffect('useLayoutEffect')],
    },
    // Custom hook files are no longer an escape hatch: only the shared primitives own effects.
    {
      filename: 'src/hooks/useMediaQuery.ts',
      code: 'import { useEffect } from "react"; export function useMediaQuery() { useEffect(() => {}, []); }',
      errors: [rawEffect('useEffect')],
    },
    {
      filename: 'src/routes/index.tsx',
      code: 'import * as React from "react"; export function Page() { React.useEffect(() => {}); React.useLayoutEffect(() => {}); return null; }',
      errors: [rawEffect('useEffect'), rawEffect('useLayoutEffect')],
    },
    // React namespace without an import (global UMD React).
    { filename, code: 'React["useLayoutEffect"](() => {});', errors: [rawEffect('useLayoutEffect')] },
    {
      filename,
      code: 'export function UserCard() { run(() => {}); return <div />; } import { useEffect as run } from "react";',
      errors: [rawEffect('useEffect')],
    },
    {
      filename,
      code: 'import React from "react"; const { useLayoutEffect: fx } = React; export function UserCard() { fx(() => {}); return <div />; }',
      errors: [rawEffect('useLayoutEffect')],
    },
    {
      filename,
      code: 'import React from "react"; const { useLayoutEffect = () => {} } = React; export function UserCard() { useLayoutEffect(() => {}); return <div />; }',
      errors: [rawEffect('useLayoutEffect')],
    },
  ],
});

void test('both presets reject raw effects in source and leave tests and stories alone', async () => {
  const rule = 'wesley/no-raw-effects';
  const cwd = path.resolve(import.meta.dirname, '..');
  const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: defineConfig({ tsconfigRootDir: cwd }) });
  const severity = async (file: string): Promise<unknown> => {
    const config: unknown = await eslint.calculateConfigForFile(file);

    return config && typeof config === 'object' && 'rules' in config && config.rules && typeof config.rules === 'object'
      ? Object.entries(config.rules).find(([name]) => name === rule)?.[1]
      : undefined;
  };

  assert.deepEqual(await severity('src/routes/index.tsx'), [2]);
  assert.deepEqual(await severity('src/hooks/useMediaQuery.ts'), [2]);
  assert.deepEqual(await severity('src/hooks/useSubscription.mts'), [2]);
  assert.equal(await severity('src/components/atoms/Card/Card.stories.tsx'), undefined);
  assert.equal(await severity('src/components/atoms/Card/Card.test.tsx'), undefined);
  assert.ok(
    (defineOxlintConfig({ tsconfigRootDir: cwd }).overrides ?? []).some(
      ({ files, rules }) => files.includes('**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}') && rules?.[rule] === 'error',
    ),
  );
});
