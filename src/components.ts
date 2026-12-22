import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type * as Prettier from 'prettier';

import { componentLayers, componentTemplates } from './component-templates.ts';
import prettierConfig from './prettier.ts';

export { componentLayers } from './component-templates.ts';

const safePascalCaseComponentName = /^[A-Z][A-Za-z0-9]{0,63}$/;

/**
 * Creates `<componentsDir>/<layer>/<name>/` with the component, CSS Module and typed story.
 * Never overwrites, and never creates a missing components or layer directory. Formats the files when the
 * project has Prettier; without it, run the project's own formatter afterwards.
 */
export async function generateComponent({
  componentsDir,
  layer,
  name,
}: {
  componentsDir: string;
  layer: string;
  name: string;
}): Promise<string[]> {
  assertValid(layer, name);
  await assertUnused(componentsDir, name);
  const folder = path.join(componentsDir, layer, name);
  await mkdir(folder).catch((error: unknown) => {
    throw new Error(
      error instanceof Error && 'code' in error && error.code === 'EEXIST'
        ? `${folder} already exists.`
        : `Layer directory not found: ${layer}.`,
    );
  });
  const files = Object.entries(componentTemplates(name, layer)).map(([file, content]) => ({
    file: path.join(folder, file),
    content,
  }));
  try {
    const prettier = await loadPrettier();
    for (const { file, content } of files) {
      const options = (await prettier?.resolveConfig(file)) ?? prettierConfig;
      const formatted = await prettier?.format(content, { ...options, filepath: file });
      await writeFile(file, formatted ?? content, { flag: 'wx' });
    }
  } catch (error) {
    await rm(folder, { recursive: true, force: true });

    throw error;
  }

  return files.map(({ file }) => file);
}

async function loadPrettier(): Promise<typeof Prettier | undefined> {
  try {
    return await import('prettier');
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ERR_MODULE_NOT_FOUND') {
      return undefined;
    }

    throw error;
  }
}

async function exists(file: string): Promise<boolean> {
  return stat(file).then(
    () => true,
    () => false,
  );
}

function assertValid(layer: string, name: string): void {
  if (!componentLayers.includes(layer)) {
    throw new Error(`Unknown layer "${layer}". Use one of: ${componentLayers.join(', ')}.`);
  }

  if (!safePascalCaseComponentName.test(name)) {
    throw new Error(`Invalid component name "${name}". Use PascalCase letters and digits, such as "PriceTag".`);
  }
}

async function assertUnused(componentsDir: string, name: string): Promise<void> {
  for (const layer of componentLayers) {
    const folder = path.join(componentsDir, layer, name);
    if ((await exists(folder)) || (await exists(`${folder}.tsx`))) {
      throw new Error(`${name} already exists in ${layer}.`);
    }
  }
}
