import { ESLint, RuleTester } from 'eslint';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it, test } from 'node:test';
import tseslint from 'typescript-eslint';

import { defineConfig } from '../dist/eslint.js';
import { preferAbortSignalTimeout, preferPromiseWithResolvers } from '../dist/modern-async.js';
import { preferArrayCopyMethods, preferTextDecoder } from '../dist/modern-builtins.js';
import { defineOxlintConfig } from '../dist/oxlint.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });
const rules = [
  'wesley/prefer-abort-signal-timeout',
  'wesley/prefer-array-copy-methods',
  'wesley/prefer-promise-with-resolvers',
  'wesley/prefer-text-decoder',
];

tester.run('prefer-promise-with-resolvers', preferPromiseWithResolvers, {
  valid: [
    'let data; new Promise((resolve, reject, value = 42) => { data = value; resolve(); });',
    'let outer; new Promise(resolve => { resolve = other; outer = resolve; });',
    'const wait = new Promise((resolve) => setTimeout(resolve, 10));',
    'new Promise(resolve => { const local = {}; local.resolve = resolve; });',
    'new Promise(resolve => { const local = { init() { this.open = resolve; } }; local.init(); });',
    'new Promise(resolve => { class Local { open = resolve; init = (this.done = resolve); } });',
    'new Promise(resolve => { class Local { static { this.done = resolve; } } });',
    'const img = new Image(); new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; });',
    'const options = {}; new Promise(resolve => { options.onSuccess = resolve; request(options); });',
    'const reader = new FileReader(); new Promise(resolve => { reader["onload"] = resolve; });',
    'const done = new Promise((resolve) => { emitter.once("done", resolve); });',
    'const value = new Promise((resolve) => { const settle = resolve; settle(1); });',
    'import Promise from "bluebird"; let open; new Promise((resolve) => { open = resolve; });',
    'let open; new Gate((resolve) => { open = resolve; });',
  ],
  invalid: [
    {
      code: 'let resolve; const ready = new Promise((r) => { resolve = r; });',
      errors: [{ messageId: 'deferred', data: { name: 'r' } }],
    },
    { code: 'let done; new Promise(r => { const Promise = null; done = r; });', errors: [{ messageId: 'deferred' }] },
    { code: 'let done; new Promise((r) => (done = r));', errors: [{ messageId: 'deferred' }] },
    { code: 'new Promise((_, rej) => { fail = rej; });', errors: [{ messageId: 'deferred' }] },
    {
      code: 'const deferred = {}; deferred.promise = new Promise((res, rej) => { deferred.resolve = res; deferred.reject = rej; });',
      errors: [{ messageId: 'deferred' }, { messageId: 'deferred' }],
    },
    {
      code: 'class Gate { open = () => {}; ready = new Promise<void>((resolve) => { this.open = resolve; }); }',
      errors: [{ messageId: 'deferred' }],
    },
  ],
});

const copyMethod = (
  method: string,
  replacement: string,
): { messageId: 'copyMethod'; data: { method: string; replacement: string } } => ({
  messageId: 'copyMethod',
  data: { method, replacement },
});

tester.run('prefer-array-copy-methods', preferArrayCopyMethods, {
  valid: [
    'items.toSorted((a, b) => a - b);',
    'items.sort();',
    '[...a, ...b].sort();',
    '[...items].map(String);',
    'items.slice(1).reverse();',
    '[1, , 3].slice().reverse();',
    'items.slice(0).reverse();',
    'const custom = { slice: () => [2, 1] }; custom.slice().sort();',
    'items.slice().map(String);',
    'items.slice().toString();',
    'Array.from(seen).sort();',
  ],
  invalid: [
    {
      code: '[...new Uint8Array([2, 10])].sort();',
      errors: [{ message: /typed arrays.*Array\.from\(items\)\.sort\(\)/u }],
    },
    { code: '[...items].sort((a, b) => a - b);', errors: [copyMethod('sort', 'toSorted')] },
    { code: '[...items].reverse();', errors: [copyMethod('reverse', 'toReversed')] },
  ],
});

const fetchWith = (controller: string): string => `fetch(url, { signal: ${controller}.signal });`;

tester.run('prefer-abort-signal-timeout', preferAbortSignalTimeout, {
  valid: [
    `const c = new AbortController(); setTimeout(function* () { c.abort(); }, 1000); ${fetchWith('c')}`,
    `const c = new AbortController(); setTimeout(() => c.abort()); ${fetchWith('c')}`,
    ...['-1', '0.5', '2147483648', 'delay', '"1000"'].map(
      (delay) => `const c = new AbortController(); setTimeout(() => c.abort(), ${delay}); ${fetchWith('c')}`,
    ),
    'const c = new AbortController(); setTimeout(() => c.abort(), 1000);',
    `const c = new AbortController(); setTimeout(() => c.abort(), ...args); ${fetchWith('c')}`,
    // A manual abort or a cancellable timer needs the controller.
    `const c = new AbortController(); setTimeout(() => c.abort(), 1000); button.onclick = () => c.abort(); ${fetchWith('c')}`,
    `const c = new AbortController(); const t = setTimeout(() => c.abort(), 1000); ${fetchWith('c')} clearTimeout(t);`,
    `const c = new AbortController(); setTimeout(() => { log(); c.abort(); }, 1000); ${fetchWith('c')}`,
    `const c = new AbortController(); setTimeout(() => c.abort(new Error("late")), 1000); ${fetchWith('c')}`,
    `const c = new AbortController(); setTimeout(() => c.abort(), 1000); register(c); ${fetchWith('c')}`,
    `const c = new AbortController(); ${fetchWith('c')} return c;`,
    `class AbortController {} const c = new AbortController(); setTimeout(() => c.abort(), 1000);`,
    `const setTimeout = schedule; const c = new AbortController(); setTimeout(() => c.abort(), 1000); ${fetchWith('c')}`,
    // A timer armed later, such as in a handler, starts its countdown after the signal is in use.
    `const c = new AbortController(); ${fetchWith('c')} button.onclick = () => { setTimeout(() => c.abort(), 1000); };`,
    `const c = new AbortController(); await ${fetchWith('c')} setTimeout(() => c.abort(), 1000);`,
    `const c = new AbortController(), response = await fetch(url, { signal: c.signal }); setTimeout(() => c.abort(), 1000);`,
  ].map((code) => ({ code: `async function load(url) { ${code} }` })),
  invalid: [
    `const c = new AbortController(); setTimeout(() => c.abort(), 1000); ${fetchWith('c')}`,
    `const c = new AbortController(); setTimeout(() => { c.abort(); }, 1000); ${fetchWith('c')}`,
    `const c = new AbortController(); setTimeout(function () { c.abort(); }, 1000); ${fetchWith('c')}`,
  ].map((code) => ({
    code: `function load(url) { ${code} }`,
    errors: [{ message: /TimeoutError.*Node.*event loop/u }],
  })),
});

tester.run('prefer-text-decoder', preferTextDecoder, {
  valid: [
    'String.fromCharCode(65);',
    'let text = ""; for (const unit of units) text += String.fromCharCode(unit);',
    'let text = ""; for (const unit of units.subarray(i, i + 4096)) text += String.fromCharCode(unit);',
    'window.btoa(String.fromCharCode(...bytes));',
    'globalThis.btoa(String.fromCharCode(...bytes));',
    'String.fromCharCode(...[0xe9, 0xd800]);',
    'String.fromCharCode(high, low);',
    'String.fromCodePoint(...points);',
    // A binary string for base64 is not text, so TextDecoder is the wrong fix.
    'btoa(String.fromCharCode?.(...bytes));',
    'btoa(String.fromCharCode(...bytes));',
    'function decode(String) { return String.fromCharCode(...bytes); }',
  ],
  invalid: [
    'String.fromCharCode(...bytes);',
    'String.fromCharCode(65, ...bytes);',
    'function encode(btoa) { return btoa(String.fromCharCode(...bytes)); }',
    'function encode(window) { return window.btoa(String.fromCharCode(...bytes)); }',
    'btoa(encoded, String.fromCharCode(...bytes));',
    'codec.btoa(String.fromCharCode(...bytes));',
    'String.fromCharCode(...[65, ...units]);',
    'const text = String.fromCharCode(...new Uint8Array(buffer));',
    'String["fromCharCode"](...bytes);',
  ].map((code) => ({ code, errors: [{ messageId: 'spreadDecode' }] })),
});

void test('both presets enable the modern API rules for every file', async () => {
  const cwd = path.resolve(import.meta.dirname, '..');
  const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: defineConfig({ tsconfigRootDir: cwd }) });
  for (const file of ['src/lib/http.ts', 'src/components/atoms/Card/Card.tsx', 'scripts/build.mjs']) {
    const config: unknown = await eslint.calculateConfigForFile(file);
    assert.ok(
      config && typeof config === 'object' && 'rules' in config && config.rules && typeof config.rules === 'object',
    );
    for (const rule of rules) {
      assert.deepEqual(Object.entries(config.rules).find(([name]) => name === rule)?.[1], [2], `${rule} in ${file}`);
    }
  }

  const overrides = defineOxlintConfig({ tsconfigRootDir: cwd }).overrides ?? [];
  for (const rule of rules) {
    assert.ok(
      overrides.some(({ files, rules: entries }) => files.includes('**/*') && entries?.[rule] === 'error'),
      rule,
    );
  }
});

void test('Oxlint runs the modern API rules through the wesley JS plugin', async () => {
  const cwd = path.resolve(import.meta.dirname, '..');
  const plugin = defineOxlintConfig({ tsconfigRootDir: cwd }).jsPlugins?.find(
    (entry) => typeof entry !== 'string' && entry.name === 'wesley',
  );
  assert.ok(plugin && typeof plugin !== 'string');
  const dir = await mkdtemp(path.join(tmpdir(), 'wesley-quality-modern-'));
  try {
    const config = {
      jsPlugins: [plugin],
      categories: { correctness: 'off' },
      rules: Object.fromEntries(rules.map((rule) => [rule, 'error'])),
    };
    await writeFile(path.join(dir, '.oxlintrc.json'), JSON.stringify(config));
    await writeFile(
      path.join(dir, 'sample.ts'),
      [
        'let open: () => void = () => {};',
        'export const ready = new Promise<void>((resolve) => { open = resolve; });',
        'export const sorted = (items: number[]): number[] => [...items].sort();',
        'const controller = new AbortController();',
        'setTimeout(() => controller.abort(), 1000);',
        'export const response = fetch("/", { signal: controller.signal });',
        'export const text = (bytes: Uint8Array): string => String.fromCharCode(...bytes);',
        'export const wait = new Promise((resolve) => setTimeout(resolve, 10));',
      ].join('\n'),
    );
    // Oxlint exits non-zero when it reports, so read stdout instead of throwing on the exit code.
    const { stdout } = spawnSync(
      path.join(cwd, 'node_modules/.bin/oxlint'),
      ['-c', path.join(dir, '.oxlintrc.json'), '--format', 'json', path.join(dir, 'sample.ts')],
      { cwd: dir, encoding: 'utf8' },
    );
    const report: unknown = JSON.parse(stdout);
    const codes =
      report && typeof report === 'object' && 'diagnostics' in report && Array.isArray(report.diagnostics)
        ? report.diagnostics.map((entry: { code?: unknown }) => entry.code)
        : [];
    assert.deepEqual(codes.toSorted(), rules.map((rule) => rule.replace(/^wesley\/(.+)$/, 'wesley($1)')).toSorted());
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
