declare const _default: {
    extends: string[];
    plugins: string[];
    ignoreFiles: string[];
    ignoreDisables: true;
    rules: {
        'color-named': string;
        'color-no-hex': boolean;
        'function-disallowed-list': RegExp[];
        'max-nesting-depth': number;
        'selector-max-id': number;
        'selector-max-compound-selectors': number;
        'selector-max-specificity': string;
        'defensive-css/require-overscroll-behavior': boolean;
        'defensive-css/require-scrollbar-gutter': boolean;
        'selector-class-pattern': string;
        'selector-pseudo-class-no-unknown': (boolean | {
            ignorePseudoClasses: string[];
        })[];
        'order/properties-order': {
            groupName: string;
            order: "flexible";
            properties: string[];
        }[];
        'defensive-css/no-accidental-hover': (boolean | {
            severity: string;
        })[];
        'defensive-css/no-list-style-none': (boolean | {
            fix: boolean;
            severity: string;
        })[];
        'defensive-css/no-mixed-vendor-prefixes': (boolean | {
            severity: string;
        })[];
        'defensive-css/no-unsafe-clamp-font-size': (boolean | {
            reportUnresolvable: (boolean | {
                severity: string;
            })[];
            severity: string;
        })[];
        'defensive-css/no-unsafe-will-change': (boolean | {
            severity: string;
        })[];
        'defensive-css/no-user-select-none': (boolean | {
            severity: string;
        })[];
        'defensive-css/require-background-repeat': (boolean | {
            severity: string;
        })[];
        'defensive-css/require-dynamic-viewport-height': (boolean | {
            severity: string;
        })[];
        'defensive-css/require-flex-wrap': (boolean | {
            severity: string;
        })[];
        'defensive-css/require-focus-visible': (boolean | {
            severity: string;
        })[];
        'defensive-css/require-forced-colors-focus': (boolean | {
            severity: string;
        })[];
        'defensive-css/require-grid-minmax': (boolean | {
            fix: boolean;
            severity: string;
        })[];
        'defensive-css/require-named-grid-lines': (boolean | {
            columns: (boolean | {
                severity: string;
            })[];
            rows: (boolean | {
                severity: string;
            })[];
        })[];
        'defensive-css/require-prefers-reduced-motion': (boolean | {
            severity: string;
        })[];
        'defensive-css/require-pure-selectors': (boolean | {
            ignoreElements: string[];
            severity: string;
        })[];
        'defensive-css/require-system-font-fallback': (boolean | {
            severity: string;
        })[];
    };
};
export default _default;
