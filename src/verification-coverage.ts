import {
  createFilesystemReader,
  type FeatureMapReader,
  normalizeFeaturesDir,
  stripIgnoredMarkdown,
} from './verification-markdown.ts';

export { type FeatureMapReader, normalizeFeaturesDir };

export interface PullRequestSummary {
  readonly body?: string | null | undefined;
  readonly head: { readonly sha: string };
  readonly base?: { readonly sha: string } | undefined;
}

export interface VerificationDeclaration {
  readonly flowImpact: 'new' | 'changed' | 'none';
  readonly recipes: string;
  readonly result: string;
  readonly evidence: string;
  readonly verifiedCommit: string;
  readonly reason: string;
}

const requiredFields = new Set(['Flow impact', 'Recipes', 'Result', 'Evidence', 'Verified commit', 'Reason']);
const placeholderReasons = new Set(['not applicable', 'no changes', 'none', 'n/a']);
const requiredRecipeHeadings = ['Sub-features', 'How to get to it (user POV)', 'Gotchas'] as const;

export const fullCommitShaPattern = /^[0-9a-f]{40}$/i;

/** Parse and validate the `## Verification coverage` block from a PR description. */
export function parseVerificationDeclaration(body: string | null | undefined): VerificationDeclaration {
  const block = extractVerificationSection(body ?? '');
  const values = extractVerificationFields(block);
  if (values.size !== requiredFields.size) {
    throw new Error('Fill all six verification fields from the PR template.');
  }

  const flowImpact = parseFlowImpact(requireField(values, 'Flow impact'));
  const reason = requireField(values, 'Reason');
  if (reason.length < 10 || placeholderReasons.has(reason.toLowerCase())) {
    throw new Error('Explain the flow impact or no-flow reason in at least 10 characters.');
  }

  return {
    flowImpact,
    recipes: requireField(values, 'Recipes'),
    result: requireField(values, 'Result'),
    evidence: requireField(values, 'Evidence'),
    verifiedCommit: requireField(values, 'Verified commit'),
    reason,
  };
}

/** Validate that `<featuresDir>/README.md` indexes every `*.md` recipe 1-to-1 and each has its 4 sections. */
export function validateFeatureMap(root: string, featuresDir: string, customReader?: FeatureMapReader): Set<string> {
  const prefix = normalizeFeaturesDir(featuresDir);
  const reader = customReader ?? createFilesystemReader(root, prefix);
  const index = stripIgnoredMarkdown(reader.readFile(`${prefix}README.md`));
  const links = [...index.matchAll(/\[[^\]]+\]\(([\w-]+\.md)\)/g)].map((match) => match[1] ?? '');
  const names = reader.listMarkdownFiles(prefix).filter((name) => name !== 'README.md');

  const uniqueLinks = new Set(links);
  if (
    links.length !== uniqueLinks.size ||
    uniqueLinks.size !== names.length ||
    names.some((n) => !uniqueLinks.has(n))
  ) {
    throw new Error(`Feature index (${prefix}README.md) must link to every recipe file exactly once.`);
  }

  if (names.length === 0) {
    throw new Error(`Feature map in ${prefix} is empty.`);
  }

  for (const name of names) {
    const recipePath = `${prefix}${name}`;
    assertRecipeSections(recipePath, reader.readFile(recipePath));
  }

  return new Set(names.map((name) => `${prefix}${name}`));
}

/** Validate a PR's verification declaration against the repository's feature map and changed files. */
export function validateVerificationCoverage(input: {
  readonly root: string;
  readonly featuresDir: string;
  readonly pr: PullRequestSummary;
  readonly changedFiles: ReadonlySet<string>;
  readonly reader?: FeatureMapReader | undefined;
}): string {
  const prefix = normalizeFeaturesDir(input.featuresDir);
  const declared = parseVerificationDeclaration(input.pr.body);
  const recipes = validateFeatureMap(input.root, input.featuresDir, input.reader);

  if (declared.flowImpact === 'none') {
    assertNoFlowProof(declared);

    return 'passed: no-flow declaration; review must assess the reason against the diff';
  }

  assertSelectedRecipesChanged(declared.recipes, recipes, input.changedFiles);
  if (!input.changedFiles.has(`${prefix}README.md`)) {
    throw new Error(`Feature index (${prefix}README.md) must change alongside affected recipes.`);
  }

  if (declared.result !== 'passed') {
    throw new Error('Affected flow is not proven; blocked or failed is not a pass.');
  }

  if (
    !fullCommitShaPattern.test(input.pr.head.sha) ||
    !fullCommitShaPattern.test(declared.verifiedCommit) ||
    declared.verifiedCommit.toLowerCase() !== input.pr.head.sha.toLowerCase()
  ) {
    throw new Error('Verified commit must match the full current PR head SHA.');
  }

  assertHttpsEvidenceUrl(declared.evidence);

  return 'passed: changed recipes and current-head proof declared; review must assess the evidence';
}

function extractVerificationSection(body: string): string {
  const cleaned = stripIgnoredMarkdown(body);
  const headings = [...cleaned.matchAll(/^## Verification coverage[ \t]*(?:\n|$)/gm)];
  if (headings.length !== 1) {
    throw new Error("Include exactly one '## Verification coverage' section.");
  }

  const first = headings[0];
  const start = (first?.index ?? 0) + (first?.[0].length ?? 0);
  const rest = cleaned.slice(start);
  const nextHeading = rest.search(/^## /m);

  return nextHeading === -1 ? rest : rest.slice(0, nextHeading);
}

function extractVerificationFields(block: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const match of block.matchAll(/^- ([\w ]+): *(.*)$/gm)) {
    const key = match[1] ?? '';
    const rawValue = (match[2] ?? '').trim().replace(/^`|`$/g, '').trim();
    if (values.has(key)) {
      throw new Error(`Duplicate verification field: ${key}.`);
    }

    values.set(key, rawValue);
  }

  return values;
}

function requireField(values: Map<string, string>, key: string): string {
  const value = values.get(key);
  if (!value) {
    throw new Error('Fill all six verification fields from the PR template.');
  }

  return value;
}

function parseFlowImpact(value: string): VerificationDeclaration['flowImpact'] {
  if (value === 'new' || value === 'changed' || value === 'none') {
    return value;
  }

  throw new Error('Flow impact must be new, changed, or none.');
}

function assertRecipeSections(recipePath: string, markdown: string): void {
  const cleaned = stripIgnoredMarkdown(markdown);
  const headings = [...cleaned.matchAll(/^## (.+)$/gm)].map((match) => (match[1] ?? '').trim());
  const headingSet = new Set(headings);
  const hasAllRequired = requiredRecipeHeadings.every((heading) => headingSet.has(heading));
  const hasDriving = headings.some((heading) => heading.startsWith('Driving it with '));
  if (!hasAllRequired || !hasDriving) {
    throw new Error(
      `Recipe ${recipePath} must include headings: Sub-features, How to get to it (user POV), Driving it with <tool>, and Gotchas.`,
    );
  }
}

function assertHttpsEvidenceUrl(value: string): void {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error('Evidence must be a valid HTTPS URL.');
  }

  if (parsed.protocol !== 'https:' || parsed.hostname === '' || parsed.username !== '' || parsed.password !== '') {
    throw new Error('Evidence must be a reviewable HTTPS URL without credentials.');
  }
}

function assertNoFlowProof(declared: VerificationDeclaration): void {
  const expected: readonly [string, string][] = [
    [declared.recipes, 'none'],
    [declared.result, 'not-applicable'],
    [declared.evidence, 'none'],
    [declared.verifiedCommit, 'none'],
  ];
  if (expected.some(([actual, want]) => actual !== want)) {
    throw new Error(
      'No-flow declarations must use Recipes: none, Result: not-applicable, Evidence: none, Verified commit: none.',
    );
  }
}

function assertSelectedRecipesChanged(
  declaredRecipes: string,
  recipes: ReadonlySet<string>,
  changedFiles: ReadonlySet<string>,
): void {
  const selected = declaredRecipes.split(',').map((item) => item.trim().replace(/^`|`$/g, '').trim());
  const uniqueSelected = new Set(selected);
  if (selected.length !== uniqueSelected.size || selected.some((item) => !recipes.has(item))) {
    throw new Error('List existing indexed recipes once each.');
  }

  if (selected.some((item) => !changedFiles.has(item))) {
    throw new Error('Every affected recipe must be updated in this PR.');
  }
}
