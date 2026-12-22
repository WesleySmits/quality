import type { ConfigOptions } from './eslint.ts';
import { defineOxlintConfig as combinedConfig } from './oxlint.ts';
import type { OxlintPreset } from './oxlint.types.ts';

export type { ConfigOptions } from './eslint.ts';

/** Plain TypeScript by default; React and TanStack Router rules are independent opt-ins. */
export function defineOxlintConfig(options: ConfigOptions): OxlintPreset {
  return combinedConfig({ react: false, tanstackRouter: false, ...options });
}
