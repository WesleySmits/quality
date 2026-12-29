import type { ESLint } from 'eslint';

import { classFile } from './class-file.ts';
import { classHandlersLast } from './class-handlers-last.ts';
import { noComponentImperativeTimer } from './component-nuance-apis.ts';
import { eventHandlerMethod } from './event-handler-method.ts';
import { exportsFirst } from './exports-first.ts';
import { noGenericFunctionNames } from './generic-function-names.ts';
import { internalAnchor } from './internal-anchor.ts';
import { noLowValueComments } from './low-value-comments.ts';
import { preferAbortSignalTimeout, preferPromiseWithResolvers } from './modern-async.ts';
import { preferArrayCopyMethods, preferTextDecoder } from './modern-builtins.ts';
import { noRawEffects } from './raw-effects.ts';
import { explainedSuppression } from './suppression.ts';
import { deterministicTests, noTestTimeout } from './test-policy.ts';
import { typeFile } from './type-file.ts';

/** The repository's own rules. ESLint receives this object; Oxlint loads this module as a JS plugin. */
export default {
  meta: { name: 'wesley' },
  rules: {
    'class-file': classFile,
    'class-handlers-last': classHandlersLast,
    'deterministic-tests': deterministicTests,
    'event-handler-method': eventHandlerMethod,
    'explained-suppression': explainedSuppression,
    'exports-first': exportsFirst,
    'internal-anchor': internalAnchor,
    'no-component-imperative-timer': noComponentImperativeTimer,
    'no-generic-function-names': noGenericFunctionNames,
    'no-low-value-comments': noLowValueComments,
    'no-raw-effects': noRawEffects,
    'no-test-timeout': noTestTimeout,
    'prefer-abort-signal-timeout': preferAbortSignalTimeout,
    'prefer-array-copy-methods': preferArrayCopyMethods,
    'prefer-promise-with-resolvers': preferPromiseWithResolvers,
    'prefer-text-decoder': preferTextDecoder,
    'type-file': typeFile,
  },
} satisfies ESLint.Plugin;
