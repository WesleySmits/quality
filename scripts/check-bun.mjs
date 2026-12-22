// Installs the packed package in an empty Bun project without Oxlint and Prettier, then uses the presets there.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const project = mkdtempSync(path.join(os.tmpdir(), 'wesley-quality-bun-'));

function bun(args, { cwd = project, status = 0 } = {}) {
  const result = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  const output = `${result.stdout}${result.stderr}`;
  assert.equal(result.status, status, `bun ${args.join(' ')}\n${output}`);

  return output;
}

function write(file, content) {
  writeFileSync(path.join(project, file), content);
}

try {
  bun(['pm', 'pack', '--destination', project], { cwd: root });
  const tarball = readdirSync(project).find((file) => file.endsWith('.tgz'));
  write('package.json', JSON.stringify({ private: true, type: 'module' }));
  write('.gitignore', 'node_modules\n');
  write(
    'tsconfig.json',
    JSON.stringify({ compilerOptions: { module: 'NodeNext', strict: true, noEmit: true, types: ['node'] } }),
  );
  bun(['add', '--dev', '--ignore-scripts', `./${tarball}`, '@types/node@26.6.11']);
  for (const name of ['oxlint', 'oxlint-tsgolint', 'prettier']) {
    assert.equal(existsSync(path.join(project, 'node_modules', name)), false, `${name} was installed`);
  }

  mkdirSync(path.join(project, 'src/components/atoms'), { recursive: true });
  const config = (react) => `import { defineOxlintConfig } from '@wesley/quality';

export default defineOxlintConfig({ tsconfigRootDir: import.meta.dirname, react: ${react} });
`;
  write('oxlint.config.ts', config(false));
  write('prettier.config.js', "export { default } from '@wesley/quality/prettier';\n");
  write('src/same.ts', 'export const isSame = (a: number, b: number): boolean => a === b;\n');
  bun(['check', '--no-script']);
  bun(['lint', '--no-script', '--max-warnings=0']);
  bun(['x', '--bun', '--no-install', 'wesley-suppression-audit']);

  write('oxlint.config.ts', config(true));
  const render = (expression) => `export function showCount(count: number, render: (node: unknown) => void): void {
  render(<div>{${expression}}</div>);
}
`;
  write('src/Count.tsx', render('count && <span>{count}</span>'));
  const react = bun(['lint', '--no-script', 'src/Count.tsx'], { status: 1 });
  assert.match(react, /jsx-no-leaked-render/);
  for (const expression of ['!!count && <span>{count}</span>', 'count ? <span>{count}</span> : null']) {
    write('src/Count.tsx', render(expression));
    bun(['lint', '--no-script', 'src/Count.tsx']);
  }

  // One native, one type-aware and one custom rule.
  write(
    'src/broken.ts',
    `export const isSame = (a: number, b: number): boolean => a == b;
export function process(): void {
  Promise.resolve();
}
`,
  );
  const findings = bun(['lint', '--no-script', '--max-warnings=0'], { status: 1 });
  for (const rule of ['eqeqeq', 'no-floating-promises', 'no-generic-function-names']) {
    assert.ok(findings.includes(rule), `bun lint did not report ${rule}:\n${findings}`);
  }

  write(
    'generate.ts',
    `import { generateComponent } from '@wesley/quality/components';

await generateComponent({ componentsDir: 'src/components', layer: 'atoms', name: 'PriceTag' });
`,
  );
  bun(['generate.ts']);
  bun(['fmt', '--no-script', '--check', 'src/components']);
  assert.match(readFileSync(path.join(project, 'src/components/atoms/PriceTag/PriceTag.tsx'), 'utf8'), /'react';/);
  console.log('The presets work in a Bun project without Oxlint and Prettier.');
} finally {
  rmSync(project, { recursive: true, force: true });
}
