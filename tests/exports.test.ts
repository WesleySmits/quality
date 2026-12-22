import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';
import stylelint from 'stylelint';

import { componentTemplates } from '../dist/component-templates.js';
import { componentLayers, generateComponent } from '../dist/components.js';
import cssLayers from '../dist/css-layers.js';
import { defineRestConfig } from '../dist/eslint-rest.js';
import { defineConfig } from '../dist/eslint.js';
import { defineOxlintConfig } from '../dist/oxlint.js';
import prettierConfig from '../dist/prettier.js';
import { findStoryCoverageProblems } from '../dist/story-coverage.js';
import stylelintConfig from '../dist/stylelint.js';

const packageRoot = path.resolve(import.meta.dirname, '..');

function isTypedExport(value: unknown): value is { default: string; types: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'default' in value &&
    'types' in value &&
    typeof value.default === 'string' &&
    typeof value.types === 'string'
  );
}

function assertExportTarget(subpath: string, target: unknown): void {
  if (typeof target === 'string') {
    assert.ok(existsSync(path.join(packageRoot, target)), `missing export target for ${subpath}: ${target}`);

    return;
  }

  assert.ok(isTypedExport(target), `unexpected export entry for ${subpath}`);
  assert.ok(existsSync(path.join(packageRoot, target.default)), `missing JS target for ${subpath}: ${target.default}`);
  assert.ok(existsSync(path.join(packageRoot, target.types)), `missing d.ts target for ${subpath}: ${target.types}`);
}

void describe('@wesley/quality compiled dist exports', () => {
  void test('React rendering uses the syntax check only in React presets', () => {
    const expected = ['error', { validStrategies: ['coerce', 'ternary'] }];
    const renderingRules = (react: boolean) =>
      defineOxlintConfig({ tsconfigRootDir: packageRoot, react })
        .overrides?.map((override) => override.rules?.['react-js/jsx-no-leaked-render'])
        .filter((entry) => entry !== undefined);
    assert.deepEqual(renderingRules(true), [expected]);
    assert.deepEqual(renderingRules(false), []);
    const configs = defineConfig({ tsconfigRootDir: packageRoot });
    assert.deepEqual(
      configs.map((config) => config.rules?.['react/jsx-no-leaked-render']).filter((entry) => entry !== undefined),
      [expected],
    );
    const shared = configs.flatMap((config) => Object.keys(config.rules ?? {}));
    assert.ok(!shared.includes('@eslint-react/no-unused-props'));
    assert.ok(!shared.includes('@eslint-react/no-leaked-conditional-rendering'));
  });

  void test('every package.json subpath export target exists on disk', () => {
    const manifest: unknown = JSON.parse(readFileSync(path.join(packageRoot, 'package.json'), 'utf8'));
    assert.ok(manifest && typeof manifest === 'object' && 'exports' in manifest);
    assert.ok(manifest.exports && typeof manifest.exports === 'object');

    for (const [subpath, target] of Object.entries(manifest.exports)) {
      assertExportTarget(subpath, target);
    }

    assert.ok('bin' in manifest && manifest.bin && typeof manifest.bin === 'object');
    for (const [name, target] of Object.entries(manifest.bin)) {
      assert.ok(
        typeof target === 'string' && existsSync(path.join(packageRoot, target)),
        `missing bin target: ${name}`,
      );
    }
  });

  void test('defineConfig, defineRestConfig, and defineOxlintConfig build valid configs with resolvable JS plugins', () => {
    const eslintConfigs = defineConfig({ tsconfigRootDir: packageRoot });
    assert.ok(Array.isArray(eslintConfigs) && eslintConfigs.length > 0);

    const restConfigs = defineRestConfig({ tsconfigRootDir: packageRoot });
    assert.ok(Array.isArray(restConfigs) && restConfigs.length > 0);

    const oxlintConfig = defineOxlintConfig({ tsconfigRootDir: packageRoot });
    assert.ok(Array.isArray(oxlintConfig.jsPlugins) && oxlintConfig.jsPlugins.length > 0);
    for (const plugin of oxlintConfig.jsPlugins) {
      const specifier = typeof plugin === 'string' ? plugin : plugin.specifier;
      assert.ok(existsSync(specifier), `Oxlint JS plugin specifier does not exist: ${specifier}`);
      assert.ok(!specifier.endsWith('.ts'), `Compiled Oxlint JS plugin must not resolve to .ts: ${specifier}`);
    }
  });

  void test('stylelint and css-layers reject disallowed layers and accept declared component layers', async () => {
    const config = {
      ...stylelintConfig,
      plugins: [...(Array.isArray(stylelintConfig.plugins) ? stylelintConfig.plugins : []), cssLayers],
      rules: {
        ...stylelintConfig.rules,
        'wesley/css-layers': [
          {
            allowedLayers: ['components'],
            orderFile: path.join(packageRoot, 'src/styles/layers.css'),
            order: '@layer reset, tokens, theme, base, components, app, utilities;',
          },
        ],
      },
    };

    const invalid = await stylelint.lint({
      code: '@layer utilities { .root { color: var(--tone); } }',
      codeFilename: path.join(packageRoot, 'Example.module.css'),
      config,
    });
    assert.ok(invalid.results.flatMap((entry) => entry.warnings).some(({ rule }) => rule === 'wesley/css-layers'));

    const valid = await stylelint.lint({
      code: '@layer components { .root { color: var(--tone); } }',
      codeFilename: path.join(packageRoot, 'Example.module.css'),
      config,
    });
    assert.deepEqual(
      valid.results.flatMap((entry) => entry.warnings),
      [],
    );
  });

  void test('prettier preset is valid and component scaffolding satisfies story coverage', async () => {
    assert.equal(prettierConfig.singleQuote, true);

    const componentsDir = await mkdtemp(path.join(tmpdir(), 'wesley-quality-components-'));
    try {
      for (const layer of componentLayers) {
        await mkdir(path.join(componentsDir, layer));
      }

      await generateComponent({ componentsDir, layer: 'atoms', name: 'PriceTag' });
      const folder = path.join(componentsDir, 'atoms/PriceTag');
      assert.deepEqual((await readdir(folder)).sort(), ['PriceTag.module.css', 'PriceTag.stories.tsx', 'PriceTag.tsx']);
      assert.match(await readFile(path.join(folder, 'PriceTag.module.css'), 'utf8'), /^@layer components \{/);
      assert.deepEqual(await findStoryCoverageProblems(componentsDir), []);
      for (const [file, template] of Object.entries(componentTemplates('PriceTag', 'atoms'))) {
        assert.equal(await readFile(path.join(folder, file), 'utf8'), template, `${file} is not in the preset's style`);
      }
    } finally {
      await rm(componentsDir, { recursive: true, force: true });
    }
  });

  void test('fallow preset and plugin JSON files parse cleanly', () => {
    for (const file of ['fallow.json', 'fallow-tooling.json', 'fallow-oxlint.json']) {
      const parsed: unknown = JSON.parse(readFileSync(path.join(packageRoot, file), 'utf8'));
      assert.ok(parsed && typeof parsed === 'object');
    }
  });
});
