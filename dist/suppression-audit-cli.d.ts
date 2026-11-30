#!/usr/bin/env node
import { ESLint } from 'eslint';
/**
 * Checks the suppression policy with inline config switched off. A directive that covers its own line, such
 * as a trailing `// oxlint-disable-line`, otherwise hides its own report from Oxlint and ESLint.
 */
export declare function auditSuppressions(cwd: string, patterns: readonly string[]): Promise<ESLint.LintResult[]>;
