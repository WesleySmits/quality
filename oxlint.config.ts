import { defineOxlintConfig } from './dist/oxlint.js';

const config = defineOxlintConfig({ tsconfigRootDir: import.meta.dirname });

export default {
  ...config,
  overrides: [
    ...(config.overrides ?? []),
    {
      files: ['src/{eslint,hybrid-rules,rules,stylelint}.ts'],
      rules: { 'max-lines-per-function': 'off', 'max-lines': 'off' },
    },
    // The shared primitives are the one place that owns raw effects for every consumer.
    { files: ['src/react.ts'], rules: { 'wesley/no-raw-effects': 'off' } },
  ],
};
