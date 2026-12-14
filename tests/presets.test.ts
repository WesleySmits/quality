import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import type { OxlintConfig } from 'oxlint';

import { defineOxlintConfig } from '@wesley/quality';
import { defineOxlintConfig as combinedConfig } from '@wesley/quality/oxlint';

const tsconfigRootDir = path.resolve(import.meta.dirname, '..');
const reactRules =
  /^(?:@eslint-react|react|react-hooks|jsx-a11y)[/-]|^wesley\/(?:no-raw-effects|no-component-imperative-timer)$/;
const routerRules = /^(?:@tanstack\/router\/|wesley\/internal-anchor$)/;

function rules(config: OxlintConfig): string[] {
  return (config.overrides ?? []).flatMap((override) => Object.keys(override.rules ?? {}));
}

void describe('modular Oxlint presets', () => {
  void test('the root defaults to plain TypeScript with shared custom rules', () => {
    const config = defineOxlintConfig({ tsconfigRootDir });
    const names = rules(config);
    assert.ok(names.includes('@typescript-eslint/no-unsafe-type-assertion'));
    assert.ok(names.includes('wesley/type-file'));
    assert.ok(names.includes('wesley/explained-suppression'));
    assert.ok(names.includes('wesley/event-handler-method'));
    assert.ok(names.includes('wesley/class-handlers-last'));
    assert.ok(names.includes('wesley/exports-first'));
    assert.equal(
      names.some((name) => reactRules.test(name) || routerRules.test(name)),
      false,
    );
    assert.equal(config.plugins?.includes('react'), false);
    assert.equal(config.plugins.includes('jsx-a11y'), false);
    assert.equal(JSON.stringify(config.jsPlugins).includes('react'), false);
    assert.equal(JSON.stringify(config.jsPlugins).includes('tanstack'), false);
  });

  void test('React opts in without enabling Router rules', () => {
    const names = rules(defineOxlintConfig({ tsconfigRootDir, react: true }));
    assert.ok(names.some((name) => reactRules.test(name)));
    assert.ok(names.includes('wesley/no-raw-effects'));
    assert.equal(
      names.some((name) => routerRules.test(name)),
      false,
    );
  });

  void test('Router opts in without enabling React rules', () => {
    const names = rules(defineOxlintConfig({ tsconfigRootDir, tanstackRouter: true }));
    assert.ok(names.includes('@tanstack/router/create-route-property-order'));
    assert.ok(names.includes('wesley/internal-anchor'));
    assert.equal(
      names.some((name) => reactRules.test(name)),
      false,
    );
  });

  void test('the legacy subpath retains the combined preset', () => {
    assert.deepEqual(
      combinedConfig({ tsconfigRootDir }),
      defineOxlintConfig({ tsconfigRootDir, react: true, tanstackRouter: true }),
    );
  });

  void test('plain TypeScript runs through Oxlint and rejects violations of shared custom rules', async () => {
    const fixture = await mkdtemp(path.join(tmpdir(), 'wesley-quality-plain-'));
    try {
      await symlink(path.join(tsconfigRootDir, 'node_modules'), path.join(fixture, 'node_modules'), 'junction');
      await writeFile(path.join(fixture, 'tsconfig.json'), JSON.stringify({ include: ['*.ts'] }));
      await writeFile(
        path.join(fixture, '.oxlintrc.json'),
        JSON.stringify(defineOxlintConfig({ tsconfigRootDir: fixture })),
      );
      const source = path.join(fixture, 'sample.types.ts');
      const binary = path.join(tsconfigRootDir, 'node_modules/.bin/oxlint');
      const args = ['--config', path.join(fixture, '.oxlintrc.json'), '--max-warnings=0', source];
      await writeFile(source, 'export type Status = "ready";\n');
      const valid = spawnSync(binary, args, { cwd: fixture, encoding: 'utf8' });
      assert.equal(valid.status, 0, `${valid.stdout}\n${valid.stderr}`);

      await writeFile(source, 'export const status = "ready";\n');
      const invalid = spawnSync(binary, args, { cwd: fixture, encoding: 'utf8' });
      assert.equal(invalid.status, 1, `${invalid.stdout}\n${invalid.stderr}`);
      assert.match(invalid.stdout, /wesley\(type-file\)/);
    } finally {
      await rm(fixture, { recursive: true, force: true });
    }
  });
});
