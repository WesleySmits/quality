/** Generated and build output that no linter checks. */
export declare const ignoredPaths: string[];
export declare const testFiles: string[];
export declare const sourceRules: {
    complexity: ["error", number];
    'max-classes-per-file': ["error", number];
    'max-depth': ["error", number];
    'max-lines': ["error", {
        max: number;
        skipBlankLines: boolean;
        skipComments: boolean;
    }];
    'max-lines-per-function': ["error", {
        max: number;
        skipBlankLines: boolean;
        skipComments: boolean;
    }];
    'max-nested-callbacks': ["error", number];
    'max-params': ["error", number];
    'no-nested-ternary': "error";
    eqeqeq: "error";
    'no-console': ["error", {
        allow: string[];
    }];
    'no-else-return': "error";
    'no-param-reassign': "error";
    'object-shorthand': "error";
    'prefer-template': "error";
    'wesley/event-handler-method': "error";
    'wesley/exports-first': "error";
    'wesley/no-low-value-comments': "error";
    '@typescript-eslint/consistent-type-imports': "error";
    '@typescript-eslint/consistent-type-exports': "error";
    '@typescript-eslint/no-import-type-side-effects': "error";
    '@typescript-eslint/no-shadow': "error";
    '@typescript-eslint/no-unsafe-type-assertion': "error";
    '@typescript-eslint/switch-exhaustiveness-check': "error";
    '@typescript-eslint/prefer-readonly': "error";
    '@typescript-eslint/consistent-type-assertions': ["error", {
        assertionStyle: string;
        objectLiteralTypeAssertions: string;
        arrayLiteralTypeAssertions: string;
    }];
};
export declare const layoutRules: {
    curly: ["error", string];
    '@stylistic/padding-line-between-statements': ["error", {
        blankLine: string;
        prev: string;
        next: string;
    }, {
        blankLine: string;
        prev: string;
        next: string;
    }, {
        blankLine: string;
        prev: string;
        next: string;
    }, {
        blankLine: string;
        prev: string;
        next: string;
    }, {
        blankLine: string;
        prev: string[];
        next: string;
    }, {
        blankLine: string;
        prev: string;
        next: string[];
    }, {
        blankLine: string;
        prev: string[];
        next: string[];
    }, {
        blankLine: string;
        prev: string;
        next: string;
    }, {
        blankLine: string;
        prev: string;
        next: string;
    }, {
        blankLine: string;
        prev: string;
        next: string;
    }, {
        blankLine: string;
        prev: string[];
        next: string;
    }, {
        blankLine: string;
        prev: string;
        next: string[];
    }, {
        blankLine: string;
        prev: string[];
        next: string[];
    }, {
        blankLine: string;
        prev: {
            selector: string;
        };
        next: string[];
    }, {
        blankLine: string;
        prev: string;
        next: string[];
    }, {
        blankLine: string;
        prev: string;
        next: string[];
    }, {
        blankLine: string;
        prev: {
            selector: string;
        };
        next: {
            selector: string;
        };
    }, {
        blankLine: string;
        prev: {
            selector: string;
        };
        next: {
            selector: string;
        };
    }];
};
export declare const classRules: {
    '@typescript-eslint/explicit-member-accessibility': ["error", {
        accessibility: string;
    }];
    '@typescript-eslint/member-ordering': ["error", {
        default: string;
        classes: (string | string[])[];
        classExpressions: (string | string[])[];
    }];
    'grouped-accessor-pairs': ["error", string];
    'wesley/class-handlers-last': "error";
    'no-restricted-syntax': ["error", {
        selector: string;
        message: string;
    }];
};
export declare const productionImportPatterns: {
    group: string[];
    message: string;
}[];
/** Check import paths as written. Fallow checks resolved dependencies between application zones. */
export declare const uiImportPatterns: {
    regex: string;
    message: string;
}[];
export declare const uiImportSyntax: {
    selector: string;
    message: string;
}[];
export declare const semanticRules: {
    'jsx-a11y/anchor-ambiguous-text': "error";
    'jsx-a11y/anchor-is-valid': ["error", {
        specialLink: string[];
    }];
    'jsx-a11y/control-has-associated-label': ["error", {
        ignoreElements: string[];
        ignoreRoles: string[];
        includeRoles: string[];
    }];
};
