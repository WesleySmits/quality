import type { OxlintConfig } from 'oxlint';

import type { ConfigOptions } from './eslint.ts';
import { defineOxlintConfig as combinedConfig } from './oxlint.ts';

export type { ConfigOptions } from './eslint.ts';

/** Plain TypeScript by default; React and TanStack Router rules are independent opt-ins. */
export function defineOxlintConfig(options: ConfigOptions): OxlintConfig {
  return combinedConfig({ react: false, tanstackRouter: false, ...options });
}
