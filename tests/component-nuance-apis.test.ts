import { RuleTester } from 'eslint';
import { describe, it } from 'node:test';
import tseslint from 'typescript-eslint';

import { noComponentImperativeTimer, noComponentUseEffect } from '../dist/component-nuance-apis.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser, parserOptions: { ecmaFeatures: { jsx: true } } },
});

tester.run('no-component-use-effect', noComponentUseEffect, {
  valid: [
    { filename: 'src/components/atoms/UserCard/UserCard.tsx', code: 'export function UserCard() { return <div />; }' },
    {
      filename: 'src/components/molecules/Dialog/useDialogFocus.ts',
      code: 'import { useEffect } from "react"; export function useDialogFocus() { useEffect(() => {}, []); }',
    },
    {
      filename: 'src/components/molecules/Dialog/useDialogFocus.tsx',
      code: 'import React from "react"; export function useDialogFocus() { React.useEffect(() => {}, []); }',
    },
    {
      filename: 'src/components/atoms/Button/Button.tsx',
      code: 'import { useState } from "react"; export function Button() { const [n] = useState(0); return <span>{n}</span>; }',
    },
    // Shadowed local bindings named useEffect or React must not false-positive.
    {
      filename: 'src/components/atoms/Shadow/Shadow.tsx',
      code: 'function useEffect(fn: () => void) { fn(); } export function Shadow() { useEffect(() => {}); return <div />; }',
    },
    {
      filename: 'src/components/atoms/Shadow/Shadow.tsx',
      code: 'const React = { useEffect: (_fn: () => void) => {} }; export function Shadow() { React.useEffect(() => {}); return <div />; }',
    },
    {
      filename: 'src/components/atoms/Shadow/Shadow.tsx',
      code: 'import React from "react"; export function Shadow() { { const React = { useEffect: (_fn: () => void) => {} }; var { useEffect: fx } = React; fx(() => {}); } return <div />; }',
    },
  ],
  invalid: [
    {
      filename: 'src/components/atoms/UserCard/UserCard.tsx',
      code: 'import { useEffect } from "react"; export function UserCard() { useEffect(() => {}, []); return <div />; }',
      errors: [{ messageId: 'useEffect' }],
    },
    {
      filename: 'src/components/atoms/UserCard/UserCard.tsx',
      code: 'import { useEffect as runEffect } from "react"; export function UserCard() { runEffect(() => {}, []); return <div />; }',
      errors: [{ messageId: 'useEffect' }],
    },
    // Call placed above its import declaration (hoisted module binding).
    {
      filename: 'src/components/atoms/UserCard/UserCard.tsx',
      code: 'export function UserCard() { runEffect(() => {}, []); return <div />; } import { useEffect as runEffect } from "react";',
      errors: [{ messageId: 'useEffect' }],
    },
    {
      filename: 'src/components/atoms/UserCard/UserCard.tsx',
      code: 'import React from "react"; export function UserCard() { React.useEffect(() => {}, []); return <div />; }',
      errors: [{ messageId: 'useEffect' }],
    },
    {
      filename: 'src/components/atoms/UserCard/UserCard.tsx',
      code: 'import * as R from "react"; export function UserCard() { R["useEffect"](() => {}, []); return <div />; }',
      errors: [{ messageId: 'useEffect' }],
    },
    // Static template literal property access and renamed destructuring from React.
    {
      filename: 'src/components/atoms/UserCard/UserCard.tsx',
      code: 'import React from "react"; export function UserCard() { React[`useEffect`](() => {}, []); return <div />; }',
      errors: [{ messageId: 'useEffect' }],
    },
    {
      filename: 'src/components/atoms/UserCard/UserCard.tsx',
      code: 'import React from "react"; const { useEffect: fx } = React; export function UserCard() { fx(() => {}, []); return <div />; }',
      errors: [{ messageId: 'useEffect' }],
    },
    // Shadowed React parameter inside the component does not hide module-scope destructuring.
    {
      filename: 'src/components/atoms/UserCard/UserCard.tsx',
      code: 'import React from "react"; const { useEffect: fx } = React; export function UserCard({ React: _r }: { React: unknown }) { fx(() => {}, []); return <div />; }',
      errors: [{ messageId: 'useEffect' }],
    },
  ],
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
