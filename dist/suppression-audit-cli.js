#!/usr/bin/env node
import { ESLint } from 'eslint';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import tseslint from 'typescript-eslint';
import wesley from "./custom-rules-plugin.js";
import { ignoredPaths } from "./rules.js";
import { suppressionRules } from "./suppression.js";
/**
 * Checks the suppression policy with inline config switched off. A directive that covers its own line, such
 * as a trailing `// oxlint-disable-line`, otherwise hides its own report from Oxlint and ESLint.
 */
export async function auditSuppressions(cwd, patterns) {
    const eslint = new ESLint({
        cwd,
        overrideConfigFile: true,
        errorOnUnmatchedPattern: false,
        overrideConfig: [
            { ignores: ignoredPaths },
            {
                files: ['**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}'],
                languageOptions: { parser: tseslint.parser },
                linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'off', reportUnusedInlineConfigs: 'off' },
                plugins: { wesley, '@typescript-eslint': tseslint.plugin },
                rules: suppressionRules,
            },
        ],
    });
    const results = await eslint.lintFiles([...patterns]);
    // noInlineConfig adds a rule-less warning for every directive it ignores. Parse errors are also rule-less, but fatal.
    return results
        .map((result) => {
        const messages = result.messages.filter(({ ruleId, fatal }) => ruleId !== null || fatal === true);
        return { ...result, messages, errorCount: messages.length, warningCount: 0 };
    })
        .filter(({ messages }) => messages.length > 0);
}
function isExecutedDirectly() {
    const entry = process.argv[1];
    try {
        return entry !== undefined && realpathSync(fileURLToPath(import.meta.url)) === realpathSync(entry);
    }
    catch {
        return false;
    }
}
if (isExecutedDirectly()) {
    const args = process.argv.slice(2);
    const results = await auditSuppressions(process.cwd(), args.length > 0 ? args : ['.']);
    const formatter = await new ESLint().loadFormatter('stylish');
    process.stdout.write(await formatter.format(results));
    process.exitCode = results.length > 0 ? 1 : 0;
}
