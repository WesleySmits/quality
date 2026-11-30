import { RuleTester } from 'eslint';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, it, test } from 'node:test';
import tseslint from 'typescript-eslint';

import { defineConfig } from '../dist/eslint.js';
import { noLowValueComments } from '../dist/low-value-comments.js';
import { defineOxlintConfig } from '../dist/oxlint.js';
import { auditSuppressions } from '../dist/suppression-audit-cli.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });
const sample = (extension: string, code: string): { filename: string; code: string } => ({
  filename: `src/probe.${extension}`,
  code: `${code}\n`,
});

type Invalid = [extension: string, code: string, messageId: string];

const invalid: Invalid[] = [
  ['ts', '// -------\nexport const result = 1;', 'divider'],
  ['js', '/* ===== */\nexport const result = 1;', 'divider'],
  ['js', '// Notes ---\nexport const result = 1;', 'divider'],
  ...['Arrange', 'Act', 'Assert:', 'Given', 'When.', 'Then'].map((step): Invalid => ['ts', `  // ${step}`, 'testStep']),
  ...['TODO', 'FIXME', 'XXX', 'HACK'].map((marker): Invalid => [
    'ts',
    `  // ${marker}: restore the retry when the API is stable.`,
    'untrackedTask',
  ]),
  ['ts', '// TODO: Close after #123.\n// FIXME: Restore timeout.', 'untrackedTask'],
  ['ts', '// Retry fallback: TODO(wesley): restore the timeout.', 'untrackedTask'],
  ['ts', '// TODO: Restore timeout.\n//\n// See #123 for tracking.', 'untrackedTask'],
  ['ts', '// Required since #123.', 'bareIssue'],
  ['ts', '// TODO: Close after #123.\n// See #456 for why cache is disabled.', 'bareIssue'],
  ['ts', '// See owner/repo#123, then #321.', 'bareIssue'],
  ['ts', '/** @param {string} id - A stable lookup key. */', 'jsdocType'],
  ['tsx', '/** @returns {void} */', 'jsdocType'],
  ['ts', '/** @param */', 'emptyTag'],
  ['js', '/** @param [limit=2] - */', 'emptyTag'],
  ['ts', '// const old = load()', 'commentedCode'],
  ['ts', '/* loadOldData(); */', 'commentedCode'],
  ['ts', '// Migration is finished.\n// oldClient.disconnect();', 'commentedCode'],
  ['ts', '// The response cache.\nexport const responseCache = new Map();', 'restatement'],
  ['ts', '/** HTTP response cache. */\nexport const HTTPResponseCache = new Map();', 'restatement'],
  ['ts', '// Alpha\n// Beta\n// Gamma\n// Delta\n// Epsilon', 'longComment'],
  ['ts', '/**\n * Alpha\n * Beta\n *\n * Gamma\n * Delta\n * Epsilon\n */', 'longComment'],
  ['ts', '// oxlint-disable-next-line no-console -- legacy #123\n// --------', 'divider'],
];

const jsdoc = [
  '/**',
  ' * Keep the lookup key stable across retries.',
  ' * Preserve casing for historical records.',
  ' * @param {string} id',
  ' * @param {{ strict: boolean }} options',
  ' * @returns {void}',
  ' */',
  'function read(id, options) { void id; void options; }',
].join('\n');

const valid: [string, string][] = [
  ['js', jsdoc],
  ['ts', '/** @param id - A stable lookup key. */'],
  ['ts', '// TODO: Remove the fallback after #123.'],
  ['ts', '// HACK: See https://example.com/issues/486.'],
  ['ts', '// TODO: Clean up after the rollout.\n// Tracked in #486.'],
  ['ts', '// regression: #123\n// quarantine: #456'],
  ['ts', '// Blend over `#123456`.'],
  ['ts', '// #767676 on white is the 4.54:1 contrast boundary.'],
  ['ts', '// Assert the stored token survives a reload.'],
  ['ts', '// Preserve the `TODO` label from the legacy system.'],
  ['ts', '// Use `loadOldData();` while comparing the two results.'],
  ['ts', '// The response cache holds only stale entries.\nexport const responseCache = new Map();'],
  ['ts', '// Response cache.\n\nexport const responseCache = new Map();'],
  ['ts', 'export const previous = 1; // Response cache.\nexport const responseCache = new Map();'],
  ['ts', '// Alpha\n// Beta\n//\n// Gamma\n// Delta'],
  ['ts', '// Alpha\n// Beta\n\n// Gamma\n// Delta\n// Epsilon'],
  [
    'ts',
    '/*\n * Copyright 2026 Example\n * Permission is granted.\n * Copies must retain this notice.\n * This software is provided as-is.\n */',
  ],
  ['ts', "// @ts-expect-error: legacy #123 accepts an invalid value.\nexport const value: number = '';"],
  ['js', '// eslint-disable-next-line no-console -- legacy #123\nconsole.log(1);'],
  ['ts', "/// <reference path='./legacy.d.ts' />"],
  ['js', "export const example = '// TODO: fake comment';"],
];

tester.run('no-low-value-comments', noLowValueComments, {
  valid: valid.map(([extension, code]) => sample(extension, code)),
  invalid: invalid.map(([extension, code, messageId]) => ({ ...sample(extension, code), errors: [{ messageId }] })),
});

void test('both presets enable no-low-value-comments for every file', () => {
  const rule = 'wesley/no-low-value-comments';
  const tsconfigRootDir = path.resolve(import.meta.dirname, '..');
  assert.ok(defineConfig({ tsconfigRootDir }).some(({ files, rules }) => !files && rules?.[rule] === 'error'));
  assert.ok(
    (defineOxlintConfig({ tsconfigRootDir }).overrides ?? []).some(
      ({ files, rules }) => files.join() === '**/*' && rules?.[rule] === 'error',
    ),
  );
});

void test('the suppression audit reports self-hiding directives and unparsable files', async () => {
  const cwd = mkdtempSync(path.join(tmpdir(), 'suppression-audit-'));
  try {
    writeFileSync(
      path.join(cwd, 'blanket.ts'),
      'export const a = (x: number): boolean => x == 1; // oxlint-disable-line\n',
    );
    writeFileSync(
      path.join(cwd, 'self.ts'),
      '// oxlint-disable-line wesley/explained-suppression\nexport const b = 1;\n',
    );
    writeFileSync(path.join(cwd, 'broken.ts'), 'export const value = ;\n');
    writeFileSync(
      path.join(cwd, 'reasoned.ts'),
      '// oxlint-disable-next-line eqeqeq -- The legacy protocol sends numeric strings.\nexport const c = (x: string): boolean => x == "1";\n',
    );
    const results = await auditSuppressions(cwd, ['.']);
    assert.deepEqual(
      results.map(({ filePath, messages }) => [path.basename(filePath), messages.map(({ ruleId }) => ruleId)]),
      [
        ['blanket.ts', ['wesley/explained-suppression']],
        ['broken.ts', [null]],
        ['self.ts', ['wesley/explained-suppression']],
      ],
    );
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
