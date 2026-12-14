/** Generated and build output that no linter checks. */
export const ignoredPaths = [
    '**/node_modules/**',
    '.claude/worktrees/**',
    '.output/**',
    '.tanstack/**',
    'dist/**',
    'storybook-static/**',
    'coverage/**',
    'test-results/**',
    'playwright-report/**',
    'src/routeTree.gen.ts',
    'src/paraglide/**',
];
export const testFiles = ['**/*.test.{js,mjs,ts,tsx}', '**/*.test-utils.{js,ts,tsx}', '**/*.stories.tsx', 'tests/**'];
export const sourceRules = {
    complexity: ['error', 10],
    'max-classes-per-file': ['error', 1],
    'max-depth': ['error', 3],
    'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
    'max-lines-per-function': ['error', { max: 80, skipBlankLines: true, skipComments: true }],
    'max-nested-callbacks': ['error', 3],
    'max-params': ['error', 3],
    'no-nested-ternary': 'error',
    eqeqeq: 'error',
    'no-console': ['error', { allow: ['warn', 'error'] }],
    'no-else-return': 'error',
    'no-param-reassign': 'error',
    'object-shorthand': 'error',
    'prefer-template': 'error',
    'wesley/event-handler-method': 'error',
    'wesley/exports-first': 'error',
    'wesley/no-low-value-comments': 'error',
    '@typescript-eslint/consistent-type-imports': 'error',
    '@typescript-eslint/consistent-type-exports': 'error',
    '@typescript-eslint/no-import-type-side-effects': 'error',
    '@typescript-eslint/no-shadow': 'error',
    '@typescript-eslint/no-unsafe-type-assertion': 'error',
    '@typescript-eslint/switch-exhaustiveness-check': 'error',
    '@typescript-eslint/prefer-readonly': 'error',
    '@typescript-eslint/consistent-type-assertions': [
        'error',
        { assertionStyle: 'as', objectLiteralTypeAssertions: 'never', arrayLiteralTypeAssertions: 'never' },
    ],
};
export const layoutRules = {
    curly: ['error', 'all'],
    '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: 'directive', next: '*' },
        { blankLine: 'any', prev: 'directive', next: 'directive' },
        { blankLine: 'always', prev: 'import', next: '*' },
        { blankLine: 'any', prev: 'import', next: 'import' },
        { blankLine: 'always', prev: ['interface', 'type', 'enum'], next: '*' },
        { blankLine: 'always', prev: '*', next: ['interface', 'type', 'enum'] },
        { blankLine: 'any', prev: ['interface', 'type', 'enum'], next: ['interface', 'type', 'enum'] },
        { blankLine: 'always', prev: 'export', next: '*' },
        { blankLine: 'always', prev: '*', next: 'export' },
        { blankLine: 'any', prev: 'singleline-export', next: 'singleline-export' },
        { blankLine: 'always', prev: ['block-like', 'class'], next: '*' },
        { blankLine: 'always', prev: '*', next: ['function', 'class'] },
        { blankLine: 'always', prev: ['case', 'default'], next: ['case', 'default'] },
        { blankLine: 'any', prev: { selector: 'SwitchCase[consequent.length=0]' }, next: ['case', 'default'] },
        { blankLine: 'always', prev: '*', next: ['return', 'throw'] },
        { blankLine: 'any', prev: 'function-overload', next: ['function', 'function-overload'] },
        {
            blankLine: 'any',
            prev: { selector: 'ExportNamedDeclaration[declaration.type="TSDeclareFunction"][declaration.declare!=true]' },
            next: { selector: 'ExportNamedDeclaration[declaration.type=/^(?:FunctionDeclaration|TSDeclareFunction)$/]' },
        },
        {
            blankLine: 'any',
            prev: { selector: 'ExportDefaultDeclaration[declaration.type="TSDeclareFunction"][declaration.declare!=true]' },
            next: { selector: 'ExportDefaultDeclaration[declaration.type=/^(?:FunctionDeclaration|TSDeclareFunction)$/]' },
        },
    ],
};
// Ranks run top to bottom; members inside one array share a rank and keep
// their written order, so fields are never sorted alphabetically and each
// getter can sit beside its setter. Abstract members rank by visibility.
const classMemberOrder = [
    ['static-field', 'static-accessor'],
    'static-initialization',
    ['static-get', 'static-set'],
    'static-method',
    ['instance-field', 'abstract-field', 'instance-accessor', 'abstract-accessor'],
    'constructor',
    ['public-instance-get', 'public-instance-set', 'public-abstract-get', 'public-abstract-set'],
    ['public-instance-method', 'public-abstract-method'],
    ['protected-instance-get', 'protected-instance-set', 'protected-abstract-get', 'protected-abstract-set'],
    ['protected-instance-method', 'protected-abstract-method'],
    ['private-instance-get', 'private-instance-set', '#private-instance-get', '#private-instance-set'],
    ['private-instance-method', '#private-instance-method'],
];
export const classRules = {
    '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'explicit' }],
    '@typescript-eslint/member-ordering': [
        'error',
        { default: 'never', classes: classMemberOrder, classExpressions: classMemberOrder },
    ],
    'grouped-accessor-pairs': ['error', 'getBeforeSet'],
    'wesley/class-handlers-last': 'error',
    'no-restricted-syntax': [
        'error',
        {
            selector: ':matches(PropertyDefinition, MethodDefinition, AccessorProperty, TSParameterProperty)[accessibility="private"]',
            message: 'Use a native #private member.',
        },
    ],
};
export const productionImportPatterns = [
    {
        group: ['**/*.fixtures*', '**/*.test*', '**/*.stories*', '**/__fixtures__/**', '**/__tests__/**'],
        message: 'Production code must not depend on fixtures, stories or test helpers.',
    },
];
// Reusable UI receives data through props. Fallow's zones block resolved application and feature
// imports; these checks cover specifiers it cannot classify: `.server` modules and server or
// persistence path segments in any zone or package. Specifiers are matched as written.
export const uiImportPatterns = [
    {
        regex: String.raw `(?:^|/)server(?:/|$)|\.server(?:\.[cm]?[jt]sx?)?$`,
        message: 'Reusable UI must not import server-only modules. Pass the data in through props.',
    },
    {
        regex: String.raw `(?:^|/)(?:db|database|persistence)(?:/|$)`,
        message: 'Reusable UI must not import database or persistence modules. Pass the data in through props.',
    },
];
// Literal specifiers that no-restricted-imports does not inspect. esquery regexes cannot contain `/`.
const specifierSelectors = [
    (pattern) => `ImportExpression > Literal.source[value=${pattern}]`,
    (pattern) => `ImportExpression > TemplateLiteral.source[expressions.length=0] > TemplateElement[value.cooked=${pattern}]`,
    (pattern) => `CallExpression[callee.name="require"] > Literal.arguments:first-child[value=${pattern}]`,
    (pattern) => `TSImportType > Literal.source[value=${pattern}]`,
];
export const uiImportSyntax = uiImportPatterns.flatMap(({ regex, message }) => specifierSelectors.map((selector) => ({
    selector: selector(`/${regex.replaceAll('/', String.raw `\x2F`)}/`),
    message,
})));
// Semantic controls beyond jsx-a11y recommended. `@eslint-react/dom-no-missing-button-type`
// (strict preset) already requires an explicit button type without rejecting dynamic values.
export const semanticRules = {
    'jsx-a11y/anchor-ambiguous-text': 'error',
    'jsx-a11y/anchor-is-valid': ['error', { specialLink: ['to'] }],
    // Options match the jsx-a11y recommended preset, which ships this rule switched off.
    'jsx-a11y/control-has-associated-label': [
        'error',
        {
            ignoreElements: ['audio', 'canvas', 'embed', 'input', 'textarea', 'tr', 'video'],
            ignoreRoles: [
                'grid',
                'listbox',
                'menu',
                'menubar',
                'radiogroup',
                'row',
                'tablist',
                'toolbar',
                'tree',
                'treegrid',
            ],
            includeRoles: ['alert', 'dialog'],
        },
    ],
};
