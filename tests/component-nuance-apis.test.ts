import { RuleTester } from 'eslint';
import { describe, it } from 'node:test';
import tseslint from 'typescript-eslint';

import { noComponentImperativeTimer } from '../dist/component-nuance-apis.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});

tester.run('no-component-imperative-timer', noComponentImperativeTimer, {
  valid: [
    {
      filename: 'src/components/molecules/Toast/useToastTimer.ts',
      code: 'export function useToastTimer(fn: () => void) { return setTimeout(fn, 100); }',
    },
    {
      filename: 'src/components/atoms/Badge/Badge.tsx',
      code: 'export function Badge({ label }: { label: string }) { return <span>{label}</span>; }',
    },
    {
      filename: 'src/components/atoms/Badge/Badge.tsx',
      code: 'const scheduler = { setTimeout: () => 0 }; scheduler.setTimeout();',
    },
    // Shadowed local bindings named setTimeout or window must not false-positive.
    {
      filename: 'src/components/atoms/Shadow/Shadow.tsx',
      code: 'const setTimeout = (_fn: () => void) => 1; export function Shadow() { setTimeout(() => {}); return <div />; }',
    },
    {
      filename: 'src/components/atoms/Shadow/Shadow.tsx',
      code: 'const window = { setTimeout: (_fn: () => void) => 1 }; export function Shadow() { window.setTimeout(() => {}); return <div />; }',
    },
  ],
  invalid: [
    {
      filename: 'src/components/atoms/Toast/Toast.tsx',
      code: 'export function Toast() { setTimeout(() => {}, 300); return <div />; }',
      errors: [{ messageId: 'timer' }],
    },
    {
      filename: 'src/components/atoms/Toast/Toast.tsx',
      code: 'export function Toast() { window.setInterval(() => {}, 1000); return <div />; }',
      errors: [{ messageId: 'timer' }],
    },
    {
      filename: 'src/components/atoms/Toast/Toast.tsx',
      code: 'export function Toast() { window?.setTimeout(() => {}, 100); return <div />; }',
      errors: [{ messageId: 'timer' }],
    },
    {
      filename: 'src/components/atoms/Toast/Toast.tsx',
      code: 'export function Toast() { globalThis.requestAnimationFrame(() => {}); return <div />; }',
      errors: [{ messageId: 'timer' }],
    },
    {
      filename: 'src/components/atoms/Toast/Toast.tsx',
      code: 'export function Toast() { self[`requestIdleCallback`](() => {}); return <div />; }',
      errors: [{ messageId: 'timer' }],
    },
  ],
});
