import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

import { componentLayers } from './component-templates.ts';

// `Button.tsx` is a component source; stories, tests, hooks, `index.tsx` and `.ts` helpers are not.
const componentFile = /^[A-Z][A-Za-z0-9]*\.tsx$/;

// A project may omit layers it does not use yet; other read failures still fail the check.
function missingAsUndefined(error: unknown): undefined {
  if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
    return undefined;
  }

  throw error;
}

async function storyImports(directory: string, files: string[]): Promise<Set<string>> {
  const sources = files.filter((file) => file.endsWith('.stories.tsx'));
  const imports = await Promise.all(
    sources.map(async (file) => {
      const source = await readFile(path.join(directory, file), 'utf8');

      return ts.preProcessFile(source, true, false).importedFiles.map(({ fileName }) => fileName);
    }),
  );

  return new Set(imports.flat());
}

async function directoryProblems(layerDir: string, directory: string): Promise<string[]> {
  const absolute = path.join(layerDir, directory);
  const entries = await readdir(absolute, { withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile()).map(({ name }) => name);
  const components = files.filter((file) => componentFile.test(file));
  const imported = await storyImports(absolute, files);
  const folderName = path.basename(directory);
  // In a layer root every component is primary; in a component folder only `<Folder>.tsx` is.
  // Other folder files are parts (such as FormFieldError) covered by the primary's story.
  const primary = directory ? components.filter((file) => file === `${folderName}.tsx`) : components;
  const problems = primary
    .filter((file) => !imported.has(`./${file}`) && !imported.has(`./${path.basename(file, '.tsx')}`))
    .map((file) => `${path.join(directory, file)}: no colocated story imports it`);
  if (directory && components.length > 0 && primary.length === 0) {
    problems.push(`${directory}: component folder has no ${folderName}.tsx`);
  }

  return problems;
}

/**
 * Check-only story coverage for the Atomic Design layers under `componentsDir`.
 * A primary component is covered when a `.stories.tsx` file in its directory imports it,
 * so composite stories such as one file for several flat pages remain valid.
 */
export async function findStoryCoverageProblems(componentsDir: string): Promise<string[]> {
  // Fails for a missing components directory so a wrong path cannot pass silently.
  await readdir(componentsDir);
  const problems = [];
  for (const layer of componentLayers) {
    const layerDir = path.join(componentsDir, layer);
    const entries = await readdir(layerDir, { recursive: true, withFileTypes: true }).catch(missingAsUndefined);
    if (!entries) {
      continue;
    }

    const directories = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => path.relative(layerDir, path.join(entry.parentPath, entry.name)));
    for (const directory of ['', ...directories]) {
      const found = await directoryProblems(layerDir, directory);
      problems.push(...found.map((problem) => path.join(layer, problem).split(path.sep).join('/')));
    }
  }

  return problems.sort();
}
