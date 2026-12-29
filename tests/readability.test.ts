import { ESLint, RuleTester } from 'eslint';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it, test } from 'node:test';
import tseslint from 'typescript-eslint';

import { defineConfig } from '../dist/eslint.js';
import { noGenericFunctionNames } from '../dist/generic-function-names.js';
import { defineOxlintConfig as plainConfig } from '../dist/index.js';
import { noLowValueComments } from '../dist/low-value-comments.js';
import { defineOxlintConfig } from '../dist/oxlint.js';

RuleTester.describe = describe;
RuleTester.it = it;

const root = path.resolve(import.meta.dirname, '..');
const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });
const genericRule = 'wesley/no-generic-function-names';
const commentRule = 'wesley/no-low-value-comments';
const strictComments = [{ allowOrdinaryComments: false }];

const validNames = [
  'function calculateInvoiceTotal() {}',
  'const processInvoice = () => 1;',
  'const resolveCustomer = function findCustomer() {};',
  'new Promise((resolve, reject) => { resolve(1); reject(new Error()); });',
  'queue.process(); Promise.resolve(1); const { resolve } = Promise;',
  'class Worker extends Base { public override execute() {} }',
  'class Worker extends Base { public process() {} }',
  'class Worker implements Task { public execute() {} }',
  'class Worker { get process() { return 1; } }',
  'const plugin: Plugin = { resolve() {} };',
  'const plugin = { resolve: () => 1 } satisfies Plugin;',
  'const plugin = { nested: { resolve() {} } } as Plugin;',
  'const commands: Command[] = [{ execute() {} }];',
  'const handlers = [{ execute() {} }] as const satisfies readonly Command[];',
  'const plugin = { resolve: (function resolve() {}) as Resolver } satisfies Plugin;',
  'const createCommand: () => Command = () => ({ execute() {} });',
  'function makeCommand(): Command { return { execute() {} }; }',
  'const makeCommand = (): Command => ({ execute: () => 1 });',
  'definePlugin({ resolve() {} });',
  'const callbacks = { [methodName]() {} };',
  'interface Task { execute(): void } declare function process(): void;',
];
const invalidNames = [
  'function process() {}',
  'async function execute() {}',
  'export default function resolve() {}',
  'function* runAlgorithm() { yield 1; }',
  'const handleData = () => 1;',
  'const process = function () {};',
  'const execute = function execute() {};',
  'const execute = (function execute() {}) satisfies Task;',
  'const process = (() => 1) satisfies Task;',
  'const task = function execute() {};',
  'class Worker { public execute() {} }',
  'class Worker { #resolve() {} }',
  'class Worker { private process() {} }',
  'class Worker { readonly #handleData = () => 1; }',
  'class Worker { public runAlgorithm = function () {}; }',
  'class Worker extends Base { #process() {} }',
  'class Worker implements Task { private execute() {} }',
  'class Worker implements Task { static execute() {} }',
  'const worker = { process() {} };',
  'const worker = { execute: () => 1 };',
  'const worker = { execute: function execute() {} };',
  'const worker = { ["resolve"]: function () {} };',
  'const worker = { [`process`]() {} };',
  'const worker = { process() {} } as const;',
  'const commands = [{ execute() {} }] as const;',
];

tester.run('no-generic-function-names', noGenericFunctionNames, {
  valid: validNames,
  invalid: invalidNames.map((code) => ({ code, errors: [{ messageId: 'genericName' }] })),
});

const validComments = [
  '/** Returns the payable amount after customer discounts. */\nexport const amount = 1;',
  'interface Rate { /** Includes all taxes. */ totalCents: number }',
  'type Invoice = { /** Inclusive of all taxes. */ charge(): number };',
  'class Rate { /** Includes all taxes. */ amountCents = 1; }',
  'const rate = { /** Includes all taxes. */ amountCents: 1 };',
  'interface Receipt { /** The customer can return the order within this window. */ return: Date }',
  '/** Includes all taxes. */\nexports.calculateTotal = function () { return 1; };',
  '/** Includes all taxes. */\nInvoice.prototype.calculateTotal = () => 1;',
  '/** @packageDocumentation */',
  '/* Copyright 2026 Example. All rights reserved. */',
  '/*! Distributed under the MIT license. */',
  '//! Distributed under the MIT license.',
  '// SPDX-License-Identifier: MIT',
  '// @vitest-environment happy-dom',
  '// @vitest-environment-options { "url": "https://example.com" }',
  '/// <reference types="node" />',
  '// @ts-expect-error: The upstream declaration omits this valid protocol variant.\nconst value = 1;',
  '/* eslint-disable no-console -- The command prints the requested report to standard output. */',
  '// oxlint-disable-next-line no-console -- The command prints the requested report to standard output.\nconsole.log(1);',
  '// prettier-ignore\nconst value = 1;',
  '/* istanbul ignore next */\nconst value = 1;',
  '/* v8 ignore next */\nconst value = 1;',
  '/*#__PURE__*/ factory();',
  '/* @__NO_SIDE_EFFECTS__ */ function createInvoice() {}',
  '//# sourceMappingURL=invoice.js.map',
  'import(/* webpackChunkName: "invoice" */ "./invoice");',
  'import(/* @vite-ignore */ modulePath);',
  '// #region contracts\n// #endregion',
  '/** @jsxImportSource react */',
  '#!/usr/bin/env node\nexport const value = 1;',
  'export const label = "// narrative text";',
];
const invalidComments = [
  { code: '// Keep the records ordered by invoice date.', messageId: 'ordinaryComment' },
  { code: '/* Keep the records ordered by invoice date. */', messageId: 'ordinaryComment' },
  { code: 'const amount = 1; // Apply the customer discount.', messageId: 'ordinaryComment' },
  { code: 'function price() { /** Finish the calculation. */ return 1; }', messageId: 'ordinaryComment' },
  { code: 'function price() { return /** Finish the calculation. */ 1; }', messageId: 'ordinaryComment' },
  { code: 'const amount = /** Apply the discount. */ 2;', messageId: 'ordinaryComment' },
  { code: 'charge(/** Add shipping. */ 8);', messageId: 'ordinaryComment' },
  { code: 'let total = 0;\n/** Apply discount. */\ntotal += 2;', messageId: 'ordinaryComment' },
  { code: '/** Send the order. */\nsendOrder();', messageId: 'ordinaryComment' },
  { code: 'const amount = 1; /** End of calculation. */', messageId: 'ordinaryComment' },
  { code: '// @business-rule Apply the customer discount.', messageId: 'ordinaryComment' },
  { code: '// @vitest-environment happy-dom\n// Apply the customer discount.', messageId: 'ordinaryComment' },
  { code: '// First explanation.\n// Second explanation.', messageId: 'ordinaryComment' },
  { code: '// --------', messageId: 'divider' },
  { code: '// TODO: Revisit the discount.', messageId: 'untrackedTask' },
  { code: '// oldDiscount();', messageId: 'commentedCode' },
  { code: '/** @returns {number} */', messageId: 'jsdocType' },
];

tester.run('source comments', noLowValueComments, {
  valid: validComments.map((code) => ({ filename: 'src/invoice.ts', code, options: strictComments })),
  invalid: invalidComments.map(({ code, messageId }) => ({
    filename: 'src/invoice.ts',
    code,
    options: strictComments,
    errors: [{ messageId }],
  })),
});

const primitiveMarker = [{ allowOrdinaryComments: false, allowedPrefixes: ['primitive:'] }];

tester.run('source comments with an allowed prefix', noLowValueComments, {
  valid: [
    { filename: 'src/invoice.ts', code: '// primitive: Native control.\nrender();', options: primitiveMarker },
    { filename: 'src/invoice.ts', code: '/* primitive: Native control. */\nrender();', options: primitiveMarker },
  ],
  invalid: [
    {
      filename: 'src/invoice.ts',
      code: '// A primitive: native control.\nrender();',
      options: primitiveMarker,
      errors: [{ messageId: 'ordinaryComment' }],
    },
    {
      filename: 'src/invoice.ts',
      code: '// primitive: Required since #123.\nrender();',
      options: primitiveMarker,
      errors: [{ messageId: 'bareIssue' }],
    },
    {
      filename: 'src/invoice.ts',
      code: '// primitive: Native control.\nrender();',
      options: strictComments,
      errors: [{ messageId: 'ordinaryComment' }],
    },
  ],
});

function oxlintDiagnostics(cwd: string, ...paths: string[]): { rule: string; file: string }[] {
  const result = spawnSync(
    path.join(root, 'node_modules/.bin/oxlint'),
    ['--config', path.join(cwd, '.oxlintrc.json'), '--format=json', ...paths],
    { cwd, encoding: 'utf8' },
  );
  assert.ok(result.status === 0 || result.status === 1, `${result.stdout}\n${result.stderr}`);
  const parsed: unknown = JSON.parse(result.stdout);
  assert.ok(parsed && typeof parsed === 'object');
  assert.ok('diagnostics' in parsed && Array.isArray(parsed.diagnostics));

  return parsed.diagnostics.map((item: unknown) => {
    assert.ok(item && typeof item === 'object');
    assert.ok('code' in item && 'filename' in item);
    assert.ok(typeof item.code === 'string' && typeof item.filename === 'string');

    return { rule: item.code.replace(/\(([^)]+)\)$/, '/$1'), file: path.basename(item.filename) };
  });
}

void test('Oxlint uses the same AST rule for positive and negative naming and comment cases', async () => {
  const fixture = await mkdtemp(path.join(tmpdir(), 'wesley-readability-'));
  try {
    await writeFile(
      path.join(fixture, '.oxlintrc.json'),
      JSON.stringify({
        jsPlugins: [{ name: 'wesley', specifier: path.join(root, 'dist/custom-rules-plugin.js') }],
        categories: { correctness: 'off' },
        rules: { [genericRule]: 'error', [commentRule]: ['error', ...strictComments] },
      }),
    );
    const cases = [
      ...validNames.map((code) => ({ code, rule: '' })),
      ...validComments.map((code) => ({ code, rule: '' })),
      ...invalidNames.map((code) => ({ code, rule: genericRule })),
      ...invalidComments.map(({ code }) => ({ code, rule: commentRule })),
    ];
    const expected: string[] = [];
    for (const [index, { code, rule }] of cases.entries()) {
      const file = `case-${String(index)}.ts`;
      await writeFile(path.join(fixture, file), `${code}\n`);
      if (rule) {
        expected.push(`${file}:${rule}`);
      }
    }

    assert.deepEqual(
      oxlintDiagnostics(fixture, '.')
        .map(({ file, rule }) => `${file}:${rule}`)
        .sort(),
      expected.sort(),
    );
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

void test('plain and combined presets protect root and nested workspace source in both linters', async () => {
  const fixture = await mkdtemp(path.join(tmpdir(), 'wesley-readability-presets-'));
  try {
    await symlink(path.join(root, 'node_modules'), path.join(fixture, 'node_modules'), 'junction');
    await writeFile(path.join(fixture, 'tsconfig.json'), JSON.stringify({ include: ['**/*.ts'] }));

    const sourceDirectories = ['src', 'packages/billing/src', 'apps/shop/src'];
    const expected: string[] = [];
    for (const [index, directory] of sourceDirectories.entries()) {
      const folder = path.join(fixture, directory);
      const invalid = `invalid-${String(index)}.ts`;
      await mkdir(folder, { recursive: true });
      await writeFile(
        path.join(folder, invalid),
        '// Apply the invoice discount.\nexport const execute = (): number => 1;\n',
      );
      await writeFile(
        path.join(folder, 'invoice.ts'),
        '/** Returns the payable amount after customer discounts. */\nexport const calculateInvoiceTotal = (): number => 1;\n',
      );
      expected.push(`${invalid}:${commentRule}`, `${invalid}:${genericRule}`);
    }

    const script = 'setup.ts';
    await writeFile(
      path.join(fixture, script),
      '// Needs a writable working directory.\nexport const execute = (): number => 1;\n',
    );
    expected.sort();

    for (const react of [false, true]) {
      const eslint = new ESLint({
        cwd: fixture,
        overrideConfigFile: true,
        overrideConfig: defineConfig({ tsconfigRootDir: fixture, react, tanstackRouter: react }),
      });
      const results = await eslint.lintFiles([...sourceDirectories, script]);
      assert.equal(results.length, sourceDirectories.length * 2 + 1);
      const findings = results.flatMap(({ filePath, messages }) =>
        messages.map(({ ruleId, message }) => `${path.basename(filePath)}:${ruleId ?? message}`),
      );
      assert.deepEqual(findings.sort(), expected);
    }

    for (const buildConfig of [plainConfig, defineOxlintConfig]) {
      const config = buildConfig({ tsconfigRootDir: fixture });
      await writeFile(path.join(fixture, '.oxlintrc.json'), JSON.stringify(config));
      const findings = oxlintDiagnostics(fixture, ...sourceDirectories, script).map(
        ({ file, rule }) => `${file}:${rule}`,
      );
      assert.deepEqual(findings.sort(), expected);
    }
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
