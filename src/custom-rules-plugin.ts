import type { ESLint } from 'eslint';

import { classFile } from './class-file.ts';
import { internalAnchor } from './internal-anchor.ts';
import { explainedSuppression } from './suppression.ts';
import { deterministicTests, noTestTimeout } from './test-policy.ts';
import { typeFile } from './type-file.ts';

/** The repository's own rules. ESLint receives this object; Oxlint loads this module as a JS plugin. */
export default {
  meta: { name: 'wesley' },
  rules: {
    'class-file': classFile,
    'deterministic-tests': deterministicTests,
    'explained-suppression': explainedSuppression,
    'internal-anchor': internalAnchor,
    'no-test-timeout': noTestTimeout,
    'type-file': typeFile,
  },
} satisfies ESLint.Plugin;
