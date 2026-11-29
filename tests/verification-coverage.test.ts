import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, test } from 'node:test';

import {
  normalizeFeaturesDir,
  parseVerificationDeclaration,
  validateFeatureMap,
  validateVerificationCoverage,
} from '../dist/verification-coverage.js';

const validSha = 'a'.repeat(40);
const featuresDir = '.agents/skills/verify/features';
const cliPath = path.resolve(import.meta.dirname, '..', 'dist', 'verification-coverage-cli.js');

const validRecipe = `# Home flow

## Sub-features
- \`home-render\`: renders heading.

## How to get to it (user POV)
- Open \`/\`.

## Driving it with T3 preview
- Navigate to \`/\` and confirm heading.

## Gotchas
- Reset to \`/\` between runs.
`;

async function createTempFixture(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'wesley-verify-coverage-'));
  const dir = path.join(root, featuresDir);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'README.md'), '# Map\n\n- [Home](home.md)\n', 'utf8');
  await writeFile(path.join(dir, 'home.md'), validRecipe, 'utf8');

  return root;
}

void describe('verification-coverage', () => {
  void test('canonicalizes feature directory spellings and rejects traversal or absolute paths', () => {
    assert.equal(normalizeFeaturesDir('docs//features'), 'docs/features/');
    assert.equal(normalizeFeaturesDir('docs/./features/'), 'docs/features/');
    assert.equal(normalizeFeaturesDir('docs\\features\\'), 'docs/features/');
    assert.throws(() => normalizeFeaturesDir('/etc/features'), /repo-relative/);
    assert.throws(() => normalizeFeaturesDir('C:\\repo\\features'), /repo-relative/);
    assert.throws(() => normalizeFeaturesDir('docs/../outside'), /traversal/);
  });

  void test('accepts valid declarations, normalizes SHA case, and ignores fenced/commented markdown', async () => {
    const root = await createTempFixture();
    try {
      const noFlowBody = [
        '## Summary',
        '```md',
        '## Verification coverage',
        '- Flow impact: changed',
        '```',
        '<!--',
        '## Verification coverage',
        '- Flow impact: new',
        '-->',
        '',
        '## Verification coverage',
        '- Flow impact: none',
        '- Recipes: none',
        '- Result: not-applicable',
        '- Evidence: none',
        '- Verified commit: none',
        '- Reason: Refactor ESLint configuration only without UI changes.',
      ].join('\n');

      assert.match(
        validateVerificationCoverage({
          root,
          featuresDir,
          pr: { body: noFlowBody, head: { sha: validSha.toUpperCase() } },
          changedFiles: new Set(['eslint.config.js']),
        }),
        /^passed: no-flow/,
      );

      // Hidden declaration inside HTML comment or fenced code alone is rejected.
      const plainDeclaration = [
        '## Verification coverage',
        '- Flow impact: none',
        '- Recipes: none',
        '- Result: not-applicable',
        '- Evidence: none',
        '- Verified commit: none',
        '- Reason: Refactor ESLint configuration only without UI changes.',
      ].join('\n');
      assert.throws(() => parseVerificationDeclaration(`<!--\n${plainDeclaration}\n-->`), /exactly one/);
      assert.throws(() => parseVerificationDeclaration(`\`\`\`md\n${plainDeclaration}\n\`\`\``), /exactly one/);

      // A fence marker inside an HTML comment must not swallow a valid declaration below it.
      const commentWithFence = `<!--\n\`\`\`md\nexample\n-->\n\n${plainDeclaration}`;
      assert.equal(parseVerificationDeclaration(commentWithFence).flowImpact, 'none');

      // An unclosed blockquoted fence ends when the blockquote ends, and `<!--` in an info string stays literal.
      const unclosedQuoteFence = `> \`\`\`md\n> example\n\n${plainDeclaration}`;
      assert.equal(parseVerificationDeclaration(unclosedQuoteFence).flowImpact, 'none');
      const infoWithComment = `\`\`\`html <!-- not a comment\n<div />\n\`\`\`\n\n${plainDeclaration}`;
      assert.equal(parseVerificationDeclaration(infoWithComment).flowImpact, 'none');

      // Uppercase SHA matches lowercase Verified commit.
      const changedBody = [
        '## Verification coverage',
        '- Flow impact: changed',
        `- Recipes: \`${featuresDir}/home.md\``,
        '- Result: passed',
        '- Evidence: https://github.com/WesleySmits/example/pull/1#issuecomment-123',
        `- Verified commit: ${validSha.toUpperCase()}`,
        '- Reason: Updated homepage hero navigation and verified in T3 preview.',
      ].join('\n');
      assert.match(
        validateVerificationCoverage({
          root,
          featuresDir: '.agents/skills/./verify//features',
          pr: { body: changedBody, head: { sha: validSha } },
          changedFiles: new Set([`${featuresDir}/README.md`, `${featuresDir}/home.md`]),
        }),
        /^passed: changed recipes/,
      );
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  void test('blocks symlink escapes and rejects headings hidden inside fenced code or HTML comments', async () => {
    const root = await createTempFixture();
    const outside = await mkdtemp(path.join(tmpdir(), 'wesley-verify-outside-'));
    try {
      const secretFile = path.join(outside, 'secret.md');
      await writeFile(secretFile, validRecipe, 'utf8');
      await symlink(secretFile, path.join(root, featuresDir, 'leak.md'));
      await writeFile(path.join(root, featuresDir, 'README.md'), '# Map\n- [Home](home.md)\n- [Leak](leak.md)\n');
      assert.throws(() => validateFeatureMap(root, featuresDir), /escapes feature directory/);

      await rm(path.join(root, featuresDir, 'leak.md'), { force: true });
      // Recipe link inside a blockquoted code fence does not satisfy the feature index.
      await writeFile(path.join(root, featuresDir, 'README.md'), '# Map\n> ```md\n> - [Home](home.md)\n> ```\n');
      assert.throws(() => validateFeatureMap(root, featuresDir), /link to every recipe file/);

      // Recipe whose required heading is only in a fenced code block fails.
      await writeFile(path.join(root, featuresDir, 'README.md'), '# Map\n- [Home](home.md)\n');
      await writeFile(
        path.join(root, featuresDir, 'home.md'),
        '# Home\n## Sub-features\n- ok\n```md\n## How to get to it (user POV)\n## Driving it with T3 preview\n## Gotchas\n```\n',
      );
      assert.throws(() => validateFeatureMap(root, featuresDir), /must include headings/);
    } finally {
      await rm(root, { recursive: true, force: true });
      await rm(outside, { recursive: true, force: true });
    }
  });

  void test('CLI runs through symlinks, rejects conflicting flags, and reads committed HEAD in PR mode', async () => {
    const root = await createTempFixture();
    const binDir = await mkdtemp(path.join(tmpdir(), 'wesley-verify-bin-'));
    try {
      execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: root });
      execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: root });
      execFileSync('git', ['config', 'user.name', 'Test'], { cwd: root });
      execFileSync('git', ['add', '.'], { cwd: root });
      execFileSync('git', ['commit', '-q', '-m', 'base'], { cwd: root });
      const baseSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();

      // Invoking through a symlink (like npm/bun .bin entries) must execute, not silently exit 0.
      const binLink = path.join(binDir, 'wesley-verification-coverage');
      await symlink(cliPath, binLink);
      const mapOutput = execFileSync(process.execPath, [binLink, '--features', featuresDir, '--check-map-only'], {
        cwd: root,
        encoding: 'utf8',
      });
      assert.match(mapOutput, /passed: verified feature map/);

      // Conflicting flags are rejected.
      assert.throws(
        () =>
          execFileSync(process.execPath, [binLink, '--features', featuresDir, '--check-map-only', '--pr-json', 'x'], {
            cwd: root,
            stdio: 'pipe',
          }),
        /Command failed/,
      );

      // Commit a broken recipe on HEAD, then fix it ONLY in the working tree: PR mode must read HEAD and fail!
      await writeFile(path.join(root, featuresDir, 'home.md'), '# Incomplete\n', 'utf8');
      await writeFile(path.join(root, featuresDir, 'README.md'), '# Map updated\n\n- [Home](home.md)\n', 'utf8');
      execFileSync('git', ['add', '.'], { cwd: root });
      execFileSync('git', ['commit', '-q', '-m', 'broken recipe'], { cwd: root });
      const headSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();

      // Working tree edit tries to disguise the broken committed recipe.
      await writeFile(path.join(root, featuresDir, 'home.md'), validRecipe, 'utf8');
      const prJsonPath = path.join(root, 'pr.json');
      await writeFile(
        prJsonPath,
        JSON.stringify({
          base: { sha: baseSha },
          head: { sha: headSha },
          body: [
            '## Verification coverage',
            '- Flow impact: changed',
            `- Recipes: \`${featuresDir}/home.md\``,
            '- Result: passed',
            '- Evidence: https://github.com/WesleySmits/example/pull/1#issuecomment-1',
            `- Verified commit: ${headSha}`,
            '- Reason: Updated homepage copy and checked in T3 preview.',
          ].join('\n'),
        }),
        'utf8',
      );
      assert.throws(
        () =>
          execFileSync(process.execPath, [binLink, '--features', featuresDir, '--pr-json', prJsonPath], {
            cwd: root,
            stdio: 'pipe',
          }),
        /Command failed/,
      );

      // Commit an updated valid recipe and verify PR mode succeeds even when invoked from a subdirectory.
      await writeFile(path.join(root, featuresDir, 'home.md'), `${validRecipe}\n- Verified updated flow.\n`, 'utf8');
      execFileSync('git', ['add', '.'], { cwd: root });
      execFileSync('git', ['commit', '-q', '-m', 'valid recipe'], { cwd: root });
      const validHeadSha = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
      await writeFile(
        prJsonPath,
        JSON.stringify({
          base: { sha: baseSha },
          head: { sha: validHeadSha },
          body: [
            '## Verification coverage',
            '- Flow impact: changed',
            `- Recipes: \`${featuresDir}/home.md\``,
            '- Result: passed',
            '- Evidence: https://github.com/WesleySmits/example/pull/1#issuecomment-2',
            `- Verified commit: ${validHeadSha}`,
            '- Reason: Updated homepage copy and checked in T3 preview.',
          ].join('\n'),
        }),
        'utf8',
      );
      const subOutput = execFileSync(process.execPath, [binLink, '--features', featuresDir, '--pr-json', prJsonPath], {
        cwd: path.join(root, featuresDir),
        encoding: 'utf8',
      });
      assert.match(subOutput, /^passed: changed recipes/);
    } finally {
      await rm(root, { recursive: true, force: true });
      await rm(binDir, { recursive: true, force: true });
    }
  });
});
