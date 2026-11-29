import { classFile } from "./class-file.js";
import { internalAnchor } from "./internal-anchor.js";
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
        'no-test-timeout': noTestTimeout,
        'type-file': typeFile,
    },
};
