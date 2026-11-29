import { RuleTester } from 'eslint';
import { describe, it } from 'node:test';
import tseslint from 'typescript-eslint';

import { classFile } from '../dist/class-file.js';
import { internalAnchor } from '../dist/internal-anchor.js';
import { explainedSuppression } from '../dist/suppression.js';
import { deterministicTests, noTestTimeout } from '../dist/test-policy.js';
import { typeFile } from '../dist/type-file.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });

tester.run('class-file', classFile, {
  valid: [
    { filename: 'Worker.ts', code: 'export class Worker {}' },
    { filename: 'Worker.ts', code: 'export const Worker = class {};' },
    { filename: 'Worker.ts', code: 'export default (class Worker {} satisfies Object);' },
    { filename: 'helpers.ts', code: 'export const run = () => 1;' },
  ],
  invalid: [
    { filename: 'other.ts', code: 'class Worker {}', errors: [{ messageId: 'uppercase' }, { messageId: 'filename' }] },
    { filename: 'Wrong.ts', code: 'const Bound = class Worker {};', errors: [{ messageId: 'filename' }] },
    { filename: 'Worker.ts', code: 'export default class {};', errors: [{ messageId: 'anonymous' }] },
    {
      filename: 'Worker.ts',
      code: 'class Worker {}; const helper = (() => 1) satisfies Function;',
      errors: [{ messageId: 'function' }],
    },
    {
      filename: 'Worker.ts',
      code: 'class Worker {}; export default (() => 1) as Function;',
      errors: [{ messageId: 'function' }],
    },
  ],
});

tester.run('type-file', typeFile, {
  valid: [
    'export interface Receipt { id: string } export type State = "ready" | "failed";',
    'import type { User } from "./user"; export type { User };',
    'import { type User } from "./user"; export { type User };',
    'export type * from "./user";',
  ].map((code) => ({ filename: 'receipt.types.ts', code })),
  invalid: [
    'export const status = "ready";',
    'export enum Status { Ready }',
    'import "./setup";',
    'import { User, type State } from "./user";',
    'export { User } from "./user";',
    'export * from "./user";',
    'export default function run() {}',
    'declare class User {}',
  ].map((code) => ({ filename: 'receipt.types.ts', code, errors: [{ messageId: 'runtime' }] })),
});

tester.run('internal-anchor', internalAnchor, {
  valid: [
    '<a href="https://tanstack.com">Docs</a>',
    '<a href="//cdn.example.com/app">CDN</a>',
    '<a href="#main">Skip</a>',
    '<a href="mailto:hello@example.com">Email</a>',
    '<a href="/files/report.pdf">Report</a>',
    '<a href="/export" download>Export</a>',
    '<a href={url}>Dynamic</a>',
    '<a href={`/posts/${id}`}>Built at runtime</a>',
    '<Link to="/about">About</Link>',
  ].map((code) => ({ filename: 'View.tsx', code })),
  invalid: [
    '<a href="/">Home</a>',
    '<a href="/about">About</a>',
    '<a href="/v1.2/docs?tab=api#auth">API</a>',
    '<a href="../settings">Settings</a>',
    "<a href={'/pricing'}>Pricing</a>",
    '<a href={`/pricing`}>Pricing</a>',
  ].map((code) => ({ filename: 'View.tsx', code, errors: [{ messageId: 'route' }] })),
});

tester.run('explained-suppression', explainedSuppression, {
  valid: [
    { filename: 'sample.ts', code: '// eslint-disable-next-line no-console -- CLI logger output\nconsole.log("hi");' },
    { filename: 'sample.ts', code: '// oxlint-disable-next-line no-console -- CLI logger output\nconsole.log("hi");' },
  ],
  invalid: [
    {
      filename: 'sample.ts',
      code: '// eslint-disable-next-line no-console\nconsole.log("hi");',
      errors: [{ messageId: 'reason' }],
    },
    {
      filename: 'sample.ts',
      code: '// eslint-disable-next-line -- just disable all\nconsole.log("hi");',
      errors: [{ messageId: 'blanket' }],
    },
  ],
});

tester.run('deterministic-tests', deterministicTests, {
  valid: [
    { filename: 'sample.test.ts', code: 'test.skip(isWindows, "POSIX permissions only");' },
    { filename: 'sample.test.ts', code: 'test("works", () => {});' },
  ],
  invalid: [
    { filename: 'sample.test.ts', code: 'page.waitForTimeout(500);', errors: [{ messageId: 'waitForTimeout' }] },
    { filename: 'sample.test.ts', code: 'test.only("focused", () => {});', errors: [{ messageId: 'focus' }] },
    { filename: 'sample.test.ts', code: 'test.skip("no reason", () => {});', errors: [{ messageId: 'skip' }] },
  ],
});

tester.run('no-test-timeout', noTestTimeout, {
  valid: [{ filename: 'src/sample.test.ts', code: 'test("fast", () => {});' }],
  invalid: [
    { filename: 'src/sample.test.ts', code: 'test.setTimeout(60000);', errors: [{ messageId: 'timeout' }] },
    {
      filename: 'src/sample.test.ts',
      code: 'test("slow", { timeout: 60000 }, () => {});',
      errors: [{ messageId: 'timeout' }],
    },
  ],
});
