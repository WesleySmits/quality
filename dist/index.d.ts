import type { ConfigOptions } from './eslint.ts';
import type { OxlintPreset } from './oxlint.types.ts';
export type { ConfigOptions } from './eslint.ts';
/** Plain TypeScript by default; React and TanStack Router rules are independent opt-ins. */
export declare function defineOxlintConfig(options: ConfigOptions): OxlintPreset;
