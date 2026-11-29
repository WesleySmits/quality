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
  ],
};
