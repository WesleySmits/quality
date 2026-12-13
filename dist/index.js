import { defineOxlintConfig as combinedConfig } from "./oxlint.js";
/** Plain TypeScript by default; React and TanStack Router rules are independent opt-ins. */
export function defineOxlintConfig(options) {
    return combinedConfig({ react: false, tanstackRouter: false, ...options });
}
