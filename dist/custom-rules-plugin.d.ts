/** The repository's own rules. ESLint receives this object; Oxlint loads this module as a JS plugin. */
declare const _default: {
    meta: {
        name: string;
    };
    rules: {
        'class-file': import("./rule.types.ts").TypedRule<"function" | "filename" | "uppercase" | "anonymous">;
        'class-handlers-last': import("./rule.types.ts").TypedRule<"handlersLast">;
        'deterministic-tests': import("./rule.types.ts").TypedRule<"focus" | "skip" | "retry" | "sleep" | "waitForTimeout">;
        'event-handler-method': import("./rule.types.ts").TypedRule<import("./event-handler-checks.ts").ListenerProblem>;
        'explained-suppression': import("./rule.types.ts").TypedRule<"reason" | "blanket">;
        'exports-first': import("./rule.types.ts").TypedRule<"exportsFirst" | "defaultExportFirst">;
        'internal-anchor': import("./rule.types.ts").TypedRule<"route">;
        'no-component-imperative-timer': import("./rule.types.ts").TypedRule<"timer">;
        'no-generic-function-names': import("./rule.types.ts").TypedRule<"genericName">;
        'no-low-value-comments': import("./rule.types.ts").TypedRule<"bareIssue" | "commentedCode" | "divider" | "emptyTag" | "jsdocType" | "longComment" | "ordinaryComment" | "restatement" | "testStep" | "untrackedTask", [{
            allowOrdinaryComments?: boolean;
            allowedPrefixes?: string[];
        }?]>;
        'no-raw-effects': import("./rule.types.ts").TypedRule<"rawEffect">;
        'no-test-timeout': import("./rule.types.ts").TypedRule<"timeout">;
        'prefer-abort-signal-timeout': import("./rule.types.ts").TypedRule<"timeoutOnly">;
        'prefer-array-copy-methods': import("./rule.types.ts").TypedRule<"copyMethod">;
        'prefer-promise-with-resolvers': import("./rule.types.ts").TypedRule<"deferred">;
        'prefer-text-decoder': import("./rule.types.ts").TypedRule<"spreadDecode">;
        'type-file': import("./rule.types.ts").TypedRule<"runtime">;
    };
};
export default _default;
