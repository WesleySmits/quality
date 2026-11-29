import type { TypedRule } from './rule.types.ts';
/** Every file a runner loads: Vitest and node:test suites, shared test utilities and Playwright specs. */
export declare const testPolicyFiles: string[];
/**
 * Vitest (5 s) and Playwright (30 s) have default per-test timeouts that a test can inflate.
 * node:test has none, so a per-test `timeout` there adds a bound and stays allowed.
 */
export declare const timeoutPolicyFiles: string[];
/**
 * Rejects test code whose result depends on wall-clock time or hides a failure:
 * fixed real sleeps, retries, committed focus and skips without a reason.
 */
export declare const deterministicTests: TypedRule<'sleep' | 'waitForTimeout' | 'retry' | 'focus' | 'skip'>;
/**
 * Rejects per-test and per-hook timeout inflation in Vitest and Playwright files.
 * Runner-level timeouts and bounded waits on actions, assertions or polls stay available.
 */
export declare const noTestTimeout: TypedRule<'timeout'>;
