import assert from 'node:assert/strict';
import { test } from 'node:test';
import stylelint from 'stylelint';

import stylelintConfig from '../dist/stylelint.js';

const warnings = async (code: string): Promise<string[]> => {
  const { results } = await stylelint.lint({ code, config: stylelintConfig });

  return results.flatMap((result) => result.warnings.map(({ rule }) => rule));
};

void test('stylelint accepts modern CSS properties and :target-current in their groups', async () => {
  assert.deepEqual(
    await warnings(
      [
        '.tooltip { position: absolute; left: 0; position-area: top; position-try-fallbacks: flip-block; z-index: 1; }',
        '.carousel { overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable; scroll-target-group: auto; }',
        '.title { white-space: normal; text-wrap: balance; }',
        '@media (prefers-reduced-motion: no-preference) { .panel { transition: display 0.2s; transition-behavior: allow-discrete; } }',
        '.marker:target-current { color: currentcolor; }',
      ].join('\n'),
    ),
    [],
  );
});

void test('stylelint orders the modern CSS properties by group', async () => {
  // Groups are flexible inside, so only a property placed in another group's run is out of order.
  const misplaced = [
    '.tooltip { display: block; position-area: top; }',
    '.tooltip { display: block; position-try-fallbacks: flip-block; }',
    '.carousel { font-size: 1rem; scroll-target-group: auto; }',
    '.title { text-wrap: balance; display: block; }',
    '.panel { transition-behavior: allow-discrete; color: currentcolor; }',
  ];
  for (const code of misplaced) {
    assert.deepEqual(await warnings(code), ['order/properties-order'], code);
  }
});
