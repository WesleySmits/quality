# @wesley/quality

Shared deterministic code-quality presets, custom Oxlint/ESLint/Stylelint rules, and Fallow boundaries across Wesley's TypeScript / React / TanStack repositories.

## Consumption

Pin a release tag in `package.json`:

```json
{
  "devDependencies": {
    "@wesley/quality": "github:WesleySmits/quality#v0.3.0"
  }
}
```

Compiled ESM JavaScript and `.d.ts` files are committed in `dist/` (and verified by `pnpm check:dist`) so `pnpm`, `bun`, and `npm` consumers require zero build scripts at install time.

## Subpath exports

- `@wesley/quality/oxlint` — `defineOxlintConfig({ tsconfigRootDir })`
- `@wesley/quality/eslint` — `defineConfig({ tsconfigRootDir })`
- `@wesley/quality/eslint-rest` — `defineRestConfig({ tsconfigRootDir })`
- `@wesley/quality/prettier` — Prettier config
- `@wesley/quality/stylelint` — Stylelint config
- `@wesley/quality/css-layers` — CSS cascade layer contract plugin
- `@wesley/quality/components` — Atomic Design scaffolding helpers
- `@wesley/quality/story-coverage` — Storybook story coverage helper
- bin `wesley-suppression-audit [paths...]` — checks the suppression policy with inline config off, so a directive cannot hide its own report (for example a trailing `// oxlint-disable-line`). Run it beside Oxlint in `lint`.
- `@wesley/quality/verification-coverage` & bin `wesley-verification-coverage` — PR verification-coverage declaration & Feature Map validator
- `@wesley/quality/fallow` / `fallow-tooling` / `fallow-oxlint` — Fallow preset & plugins

## Custom `wesley/*` rules

- `wesley/class-file`, `wesley/type-file`, `wesley/internal-anchor`, `wesley/explained-suppression`, `wesley/deterministic-tests`, `wesley/no-test-timeout`
- `wesley/no-low-value-comments` — comments may only state contracts, decisions and non-obvious usage. Rejects section dividers, test-step labels, TODO/FIXME/HACK without a linked issue, bare issue numbers, JSDoc types in TypeScript, empty JSDoc tags, commented-out code, comments that repeat the next declaration's name, and comments longer than four lines. Directives and license headers are exempt.
- `wesley/no-component-use-effect` — disallows raw `useEffect` in `src/components/**/*.{jsx,tsx}` (dedicated `use*.ts(x)` hooks and tests/stories are exempt)
- `wesley/no-component-imperative-timer` — disallows imperative `setTimeout`/`setInterval`/`requestAnimationFrame`/`requestIdleCallback` in `src/components/**/*.{jsx,tsx}` (dedicated `use*.ts(x)` hooks and tests/stories are exempt)

## Releasing

1. Edit source in `src/` and add/update tests in `tests/`.
2. Run `pnpm check` (rebuilds `dist/`, typechecks, lints, formats, runs tests, verifies `dist/` freshness).
3. Bump `"version"` in `package.json`, commit, tag `vX.Y.Z`, and push the tag.
