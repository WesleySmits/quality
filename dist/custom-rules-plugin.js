import { classFile } from "./class-file.js";
import { classHandlersLast } from "./class-handlers-last.js";
import { noComponentImperativeTimer } from "./component-nuance-apis.js";
import { eventHandlerMethod } from "./event-handler-method.js";
import { exportsFirst } from "./exports-first.js";
import { noGenericFunctionNames } from "./generic-function-names.js";
import { internalAnchor } from "./internal-anchor.js";
import { noLowValueComments } from "./low-value-comments.js";
import { preferAbortSignalTimeout, preferPromiseWithResolvers } from "./modern-async.js";
import { preferArrayCopyMethods, preferTextDecoder } from "./modern-builtins.js";
import { noRawEffects } from "./raw-effects.js";
import { explainedSuppression } from "./suppression.js";
import { deterministicTests, noTestTimeout } from "./test-policy.js";
import { typeFile } from "./type-file.js";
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
};
