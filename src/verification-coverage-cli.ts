#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  type FeatureMapReader,
  fullCommitShaPattern,
  normalizeFeaturesDir,
  type PullRequestSummary,
  validateFeatureMap,
  validateVerificationCoverage,
} from './verification-coverage.ts';

interface CliOptions {
  readonly featuresDir: string;
  readonly prJsonPath?: string | undefined;
  readonly checkMapOnly: boolean;
}

function validateCliOptions(options: CliOptions): CliOptions {
  if (options.featuresDir === '') {
    throw new Error('Usage: wesley-verification-coverage --features <dir> (--pr-json <file> | --check-map-only)');
  }

  if (options.checkMapOnly && options.prJsonPath !== undefined) {
    throw new Error('Pass either --pr-json <file> or --check-map-only, not both.');
  }

  if (!options.checkMapOnly && !options.prJsonPath) {
    throw new Error('Pass either --pr-json <file> or --check-map-only.');
  }

  return options;
}

function parseArgs(argv: readonly string[]): CliOptions {
  let featuresDir = '';
  let prJsonPath: string | undefined;
  let checkMapOnly = false;

  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === '--features') {
      featuresDir = argv[index + 1] ?? '';
      index += 1;
    } else if (flag === '--pr-json') {
      prJsonPath = argv[index + 1] ?? '';
      index += 1;
    } else if (flag === '--check-map-only') {
      checkMapOnly = true;
    } else {
      throw new Error(`Unknown argument: ${String(flag)}`);
    }
  }

  return validateCliOptions({ featuresDir, prJsonPath, checkMapOnly });
}

function git(args: readonly string[], cwd?: string): string {
  return execFileSync('git', args, { encoding: 'utf8', ...(cwd ? { cwd } : {}) });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function parsePullRequestSummary(value: unknown): PullRequestSummary {
  if (!isRecord(value) || !isRecord(value.head) || typeof value.head.sha !== 'string') {
    throw new Error('PR JSON must contain head.sha.');
  }

  const body = typeof value.body === 'string' || value.body === null ? value.body : undefined;
  const base = isRecord(value.base) && typeof value.base.sha === 'string' ? { sha: value.base.sha } : undefined;

  return { body, head: { sha: value.head.sha }, base };
}

/** Read feature-map files directly from a verified Git commit tree (ignoring dirty working-tree files and symlinks). */
function createGitCommitReader(root: string, commitSha: string, prefix: string): FeatureMapReader {
  const rawTree = git(['ls-tree', '--full-tree', '-z', commitSha, '--', prefix], root);
  const files = new Set<string>();
  for (const entry of rawTree.split('\0')) {
    if (entry === '') {
      continue;
    }

    const tabIndex = entry.indexOf('\t');
    if (tabIndex === -1) {
      continue;
    }

    const meta = entry.slice(0, tabIndex).split(' ');
    const mode = meta[0];
    const filePath = entry.slice(tabIndex + 1);
    // Only regular blob entries (100644/100755); exclude symlinks (120000) and subtrees.
    if ((mode === '100644' || mode === '100755') && filePath.startsWith(prefix)) {
      const name = filePath.slice(prefix.length);
      if (!name.includes('/') && name.endsWith('.md')) {
        files.add(name);
      }
    }
  }

  return {
    listMarkdownFiles: () => Array.from(files).sort(),
    readFile: (relativePath) => {
      if (!relativePath.startsWith(prefix) || !files.has(relativePath.slice(prefix.length))) {
        throw new Error(`Committed recipe is missing or not a regular file at ${commitSha}: ${relativePath}`);
      }

      return git(['show', `${commitSha}:${relativePath}`], root);
    },
  };
}

export function runCli(argv: readonly string[]): string {
  const options = parseArgs(argv);
  const root = git(['rev-parse', '--show-toplevel']).trim();
  const prefix = normalizeFeaturesDir(options.featuresDir);
  if (options.checkMapOnly) {
    const recipes = validateFeatureMap(root, options.featuresDir);

    return `passed: verified feature map in ${prefix} (${String(recipes.size)} recipes)`;
  }

  const prRaw: unknown = JSON.parse(readFileSync(options.prJsonPath ?? '', 'utf8'));
  const pr = parsePullRequestSummary(prRaw);
  if (!fullCommitShaPattern.test(pr.head.sha)) {
    throw new Error('PR JSON head.sha must be a 40-character hex commit SHA.');
  }

  const head = git(['rev-parse', 'HEAD'], root).trim();
  if (head.toLowerCase() !== pr.head.sha.toLowerCase()) {
    throw new Error('Checkout HEAD does not match the current PR head.');
  }

  const baseSha = pr.base?.sha;
  if (!baseSha || !fullCommitShaPattern.test(baseSha)) {
    throw new Error('PR JSON base.sha must be a 40-character hex commit SHA.');
  }

  const mergeBase = git(['merge-base', baseSha, head], root).trim();
  const changed = new Set(
    git(['diff', '--name-only', '--no-renames', '-z', mergeBase, head], root)
      .split('\0')
      .filter((entry) => entry !== ''),
  );

  return validateVerificationCoverage({
    root,
    featuresDir: options.featuresDir,
    pr,
    changedFiles: changed,
    reader: createGitCommitReader(root, head, prefix),
  });
}

function isExecutedDirectly(): boolean {
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }

  try {
    return realpathSync(fileURLToPath(import.meta.url)) === realpathSync(entry);
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  try {
    process.stdout.write(`${runCli(process.argv.slice(2))}\n`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`verification-coverage failed: ${message}\n`);
    process.exit(1);
  }
}
