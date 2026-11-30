import type { ESLint } from 'eslint';

import { classFile } from './class-file.ts';
import { noComponentImperativeTimer, noComponentUseEffect } from './component-nuance-apis.ts';
import { internalAnchor } from './internal-anchor.ts';
import { noLowValueComments } from './low-value-comments.ts';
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
    'no-component-imperative-timer': noComponentImperativeTimer,
    'no-component-use-effect': noComponentUseEffect,
    'no-low-value-comments': noLowValueComments,
    'no-test-timeout': noTestTimeout,
    'type-file': typeFile,
  },
} satisfies ESLint.Plugin;
