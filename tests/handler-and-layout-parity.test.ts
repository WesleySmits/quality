import { ESLint } from 'eslint';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

import { componentTemplates } from '../dist/component-templates.js';
import { defineConfig } from '../dist/eslint.js';
import { defineOxlintConfig } from '../dist/oxlint.js';

const tsconfigRootDir = path.resolve(import.meta.dirname, '..');

void describe('ESLint and Oxlint parity for handler, ordering, and layout rules', () => {
  void test('both linters agree on valid and invalid fixtures including member-ordering, layout, and test exemptions', async () => {
    const fixture = await mkdtemp(path.join(tmpdir(), 'wesley-quality-parity-'));
    try {
      await symlink(path.join(tsconfigRootDir, 'node_modules'), path.join(fixture, 'node_modules'), 'junction');
      await mkdir(path.join(fixture, 'src'), { recursive: true });
      await writeFile(
        path.join(fixture, 'tsconfig.json'),
        JSON.stringify({
          compilerOptions: {
            target: 'ES2024',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            jsx: 'react-jsx',
            strict: true,
            types: ['node'],
          },
          include: ['src/**/*.ts', 'src/**/*.tsx'],
        }),
      );
      await writeFile(
        path.join(fixture, '.oxlintrc.json'),
        JSON.stringify(defineOxlintConfig({ tsconfigRootDir: fixture, react: false, tanstackRouter: false })),
      );

      const validPanel = [
        'export class Panel {',
        '  readonly #target: EventTarget;',
        '  #lastLabel = "";',
        '',
        '  public constructor(target: EventTarget) {',
        '    this.#target = target;',
        '  }',
        '',
        '  public get lastLabel(): string {',
        '    return this.#lastLabel;',
        '  }',
        '',
        '  public mount(signal: AbortSignal): void {',
        '    this.#target.addEventListener(',
        '      "keydown",',
        '      (event) => {',
        '        this.#handleKeyDown(event);',
        '      },',
        '      { signal },',
        '    );',
        '    this.#target.addEventListener("click", this.#handleClick);',
        '  }',
        '',
        '  public unmount(): void {',
        '    this.#target.removeEventListener("click", this.#handleClick);',
        '  }',
        '',
        '  #describe(event: Event): string {',
        '    switch (event.type) {',
        '      case "keydown":',
        '      case "keyup":',
        '        return event.type;',
        '',
        '      default:',
        '        return "other";',
        '    }',
        '  }',
        '',
        '  readonly #handleClick = (event: Event): void => {',
        '    this.#lastLabel = this.#describe(event);',
        '  };',
        '',
        '  #handleKeyDown(event: Event): void {',
        '    const label = this.#describe(event);',
        '    if (!label) {',
        '      return;',
        '    }',
        '',
        '    this.#lastLabel = label;',
        '  }',
        '}',
        '',
      ].join('\n');

      const validModule = [
        'import * as events from "node:events";',
        'import type { EventEmitter } from "node:events";',
        '',
        'export type Mode = "a" | "b";',
        'export type Label = string;',
        '',
        'export interface Emitter {',
        '  on(event: string, listener: (chunk: string) => void): void;',
        '  off(event: string, listener: (chunk: string) => void): void;',
        '}',
        '',
        'export default function format(value: string): string;',
        'export default function format(value: string | number): string {',
        '  const normalized = normalize(String(value));',
        '  if (!normalized) {',
        '    throw new Error("empty");',
        '  }',
        '',
        '  return normalized;',
        '}',
        '',
        'export function attach(emitter: Emitter, nodeEmitter: EventEmitter, eventName: string): () => void {',
        '  const handleIncomingChunk = (chunk: string): void => {',
        '    void normalize(chunk);',
        '  };',
        '',
        '  emitter.on("data", handleIncomingChunk);',
        '  void events.once(nodeEmitter, eventName);',
        '',
        '  return () => {',
        '    emitter.off("data", handleIncomingChunk);',
        '  };',
        '}',
        '',
        'function normalize(value: string): string {',
        '  return value.trim();',
        '}',
        '',
      ].join('\n');

      const validTest = [
        'export function setup(target: EventTarget): string[] {',
        '  const seen: string[] = [];',
        '  target.addEventListener("click", (event) => {',
        '    seen.push(event.type);',
        '  });',
        '',
        '  return seen;',
        '}',
        '',
      ].join('\n');

      const invalidPanel = [
        'export class BadPanel {',
        '  readonly #target: EventTarget;',
        '  #count = 0;',
        '',
        '  public constructor(target: EventTarget) {',
        '    this.#target = target;',
        '  }',
        '',
        '  public get count(): number {',
        '    return this.#count;',
        '  }',
        '',
        '  public mount(): void {',
        '    this.#target.addEventListener("keydown", (event) => {',
        '      this.#count += event.type.length;',
        '      this.#handleKeyDown();',
        '    });',
        '  }',
        '',
        '  public unmount(): void {',
        '    this.#target.removeEventListener("keydown", this.#handleKeyDown.bind(this));',
        '  }',
        '',
        '  #handleKeyDown(): void {',
        '    this.#reset();',
        '  }',
        '',
        '  #reset(): void {',
        '    this.#count = 0;',
        '  }',
        '}',
        '',
      ].join('\n');

      const invalidModule = [
        'import format, { type Emitter } from "./valid-module.ts";',
        'function helper(value: string): string {',
        '  return format(value);',
        '}',
        'function deferred(emitter: Emitter, value: string): string {',
        '  const onData = (chunk: string): void => {',
        '    console.error(chunk);',
        '  };',
        '',
        '  emitter.on("data", onData);',
        '  const out = helper(value);',
        '  if (!out) {',
        '    console.error("empty");',
        '    throw new Error("empty");',
        '  }',
        '',
        '  return `${out}:${String(config)}`;',
        '}',
        '',
        'const config = 1;',
        'type Config = typeof config;',
        '',
        'export { deferred, type Config };',
        '',
      ].join('\n');

      const invalidClassSpacing = [
        'class CompactPanel {',
        '  public ping(): number {',
        '    return 1;',
        '  }',
        '}',
        'const marker = 1;',
        '',
        'export { CompactPanel, marker };',
        '',
      ].join('\n');

      const files = {
        validPanel: path.join(fixture, 'src/Panel.ts'),
        validModule: path.join(fixture, 'src/valid-module.ts'),
        validTest: path.join(fixture, 'src/panel.test.ts'),
        invalidPanel: path.join(fixture, 'src/BadPanel.ts'),
        invalidModule: path.join(fixture, 'src/invalid-module.ts'),
        invalidClassSpacing: path.join(fixture, 'src/CompactPanel.ts'),
      };

      await writeFile(files.validPanel, validPanel);
      await writeFile(files.validModule, validModule);
      await writeFile(files.validTest, validTest);
      await writeFile(files.invalidPanel, invalidPanel);
      await writeFile(files.invalidModule, invalidModule);
      await writeFile(files.invalidClassSpacing, invalidClassSpacing);

      const eslint = new ESLint({
        cwd: fixture,
        overrideConfigFile: true,
        overrideConfig: defineConfig({ tsconfigRootDir: fixture, react: false, tanstackRouter: false }),
      });

      const oxlintBin = path.join(tsconfigRootDir, 'node_modules/.bin/oxlint');
      const runOxlint = (file: string): { status: number | null; rules: string[]; output: string } => {
        const res = spawnSync(
          oxlintBin,
          ['--config', path.join(fixture, '.oxlintrc.json'), '--format=json', '--max-warnings=0', file],
          { cwd: fixture, encoding: 'utf8' },
        );
        const parsed: unknown = res.stdout.trim() ? JSON.parse(res.stdout) : { diagnostics: [] };
        const diagnostics =
          parsed && typeof parsed === 'object' && 'diagnostics' in parsed && Array.isArray(parsed.diagnostics)
            ? parsed.diagnostics
            : [];
        const rules = diagnostics
          .map((item: unknown) =>
            item && typeof item === 'object' && 'code' in item && typeof item.code === 'string'
              ? item.code.replace(/\(([^)]+)\)$/, '/$1')
              : '',
          )
          .filter(Boolean)
          .sort();

        return { status: res.status, rules, output: `${res.stdout}\n${res.stderr}` };
      };

      const runEslint = async (file: string): Promise<string[]> => {
        const [result] = await eslint.lintFiles([file]);

        return (result?.messages ?? []).map((msg) => msg.ruleId ?? '').sort();
      };

      for (const file of [files.validPanel, files.validModule, files.validTest]) {
        assert.deepEqual(await runEslint(file), [], `ESLint failed on valid fixture ${path.basename(file)}`);
        const ox = runOxlint(file);
        assert.equal(ox.status, 0, `Oxlint failed on valid fixture ${path.basename(file)}: ${ox.output}`);
      }

      const expectedBadPanel = [
        'wesley/class-handlers-last',
        'wesley/event-handler-method',
        'wesley/event-handler-method',
      ];
      assert.deepEqual(await runEslint(files.invalidPanel), expectedBadPanel);
      assert.deepEqual(runOxlint(files.invalidPanel).rules, expectedBadPanel);

      const expectedBadModule = [
        '@stylistic/padding-line-between-statements',
        '@stylistic/padding-line-between-statements',
        '@stylistic/padding-line-between-statements',
        '@stylistic/padding-line-between-statements',
        'wesley/event-handler-method',
        'wesley/exports-first',
      ];
      assert.deepEqual(await runEslint(files.invalidModule), expectedBadModule);
      assert.deepEqual(runOxlint(files.invalidModule).rules, expectedBadModule);

      const expectedClassSpacing = ['@stylistic/padding-line-between-statements'];
      assert.deepEqual(await runEslint(files.invalidClassSpacing), expectedClassSpacing);
      assert.deepEqual(runOxlint(files.invalidClassSpacing).rules, expectedClassSpacing);

      const storyTemplate = componentTemplates('PriceTag', 'atoms')['PriceTag.stories.tsx'] ?? '';
      const storyFile = path.join(fixture, 'src/PriceTag.stories.tsx');
      await writeFile(storyFile, storyTemplate);
      const [storyResult] = await eslint.lintFiles([storyFile]);
      assert.ok(storyResult);
      assert.equal(storyResult.fatalErrorCount, 0);
      assert.deepEqual(
        storyResult.messages.filter(({ ruleId }) => ruleId === '@stylistic/padding-line-between-statements'),
        [],
      );
      assert.deepEqual(
        runOxlint(storyFile).rules.filter((rule) => rule === '@stylistic/padding-line-between-statements'),
        [],
      );
    } finally {
      await rm(fixture, { recursive: true, force: true });
    }
  });
});
