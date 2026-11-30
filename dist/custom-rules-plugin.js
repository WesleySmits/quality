import { classFile } from "./class-file.js";
import { noComponentImperativeTimer, noComponentUseEffect } from "./component-nuance-apis.js";
import { internalAnchor } from "./internal-anchor.js";
import { noLowValueComments } from "./low-value-comments.js";
import { explainedSuppression } from "./suppression.js";
import { deterministicTests, noTestTimeout } from "./test-policy.js";
import { typeFile } from "./type-file.js";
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
};
