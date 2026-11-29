import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const tsc = path.join(root, 'node_modules', '.bin', 'tsc');
const committedDist = path.join(root, 'dist');
const tempRoot = mkdtempSync(path.join(os.tmpdir(), 'wesley-quality-dist-'));

function listFiles(dir, prefix = '') {
  const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));

  return entries.flatMap((entry) => {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;

    return entry.isDirectory() ? listFiles(path.join(dir, entry.name), rel) : [rel];
  });
}

try {
  execFileSync(tsc, ['-p', path.join(root, 'tsconfig.build.json'), '--outDir', tempRoot], {
    cwd: root,
    stdio: 'inherit',
  });

  const expected = listFiles(tempRoot);
  const actual = listFiles(committedDist);

  if (JSON.stringify(expected) !== JSON.stringify(actual)) {
    console.error('dist/ file list is out of sync with src/. Run `pnpm build` and commit dist/.');
    process.exit(1);
  }

  for (const rel of expected) {
    const expectedBuf = readFileSync(path.join(tempRoot, rel));
    const actualBuf = readFileSync(path.join(committedDist, rel));
    if (!expectedBuf.equals(actualBuf)) {
      console.error(`dist/${rel} is out of sync with src/. Run \`pnpm build\` and commit dist/.`);
      process.exit(1);
    }
  }

  console.log(`dist/ matches src/ (${expected.length} files verified).`);
} finally {
  rmSync(tempRoot, { recursive: true, force: true });
}
