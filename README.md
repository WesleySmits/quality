# @wesley/quality

Shared deterministic code-quality presets, custom Oxlint/ESLint/Stylelint rules, and Fallow boundaries across Wesley's TypeScript / React / TanStack repositories.

## Consumption

Pin a release tag in `package.json`:

```json
{
  "devDependencies": {
    "@wesley/quality": "github:WesleySmits/quality#v0.5.0"
  }
}
```

Compiled ESM JavaScript and `.d.ts` files are committed in `dist/` (and verified by `pnpm check:dist`) so `pnpm`, `bun`, and `npm` consumers require zero build scripts at install time.

### Plain TypeScript and opt-in modules

Until a release includes the root preset, pin the full Git commit that provides it. The v0.4.0 tag only has the combined lint presets.

The root export defaults to plain TypeScript, including the shared type-safety, class, imports, layout, suppression and test policies. It enables no React, accessibility or TanStack Router rules:

```ts
import { defineOxlintConfig } from '@wesley/quality';

export default defineOxlintConfig({ tsconfigRootDir: import.meta.dirname });
```

Enable modules independently with `react: true` and `tanstackRouter: true` in the same options object. React adds component, accessibility and effect policies; Router adds route property order and internal-anchor policies. For example:

```ts
export default defineOxlintConfig({
  tsconfigRootDir: import.meta.dirname,
  react: true,
  tanstackRouter: true,
});
```

The existing `/oxlint` and `/eslint` entrypoints retain their combined React + Router defaults; they accept the same flags to turn individual modules off. `/react` continues to provide the existing effect hooks. React users still run `/eslint-rest` for the two typed React rules that Oxlint cannot execute; plain TypeScript does not need that remainder.

Oxlint 1.90–1.x is supported, with 1.97.0 used for validation. Install the matching `oxlint-tsgolint` version required by your Oxlint release for type-aware linting (1.97.0 requires 7.0.2008 or later). Consumers may use TypeScript 7.0.2: the ESLint-based JS plugins use this package's private TypeScript 6.0.3 dependency, rather than expecting the consumer compiler to expose the old JavaScript compiler API. Native type-aware rules use Oxlint's tsgolint. React, Stylelint and Prettier are optional peers; install the tools and runtimes for the entrypoints you use. The ESLint engine is included for the shared config translation and JS plugins.

## Subpath exports

- `@wesley/quality` — plain TypeScript `defineOxlintConfig({ tsconfigRootDir, react?, tanstackRouter? })`
- `@wesley/quality/oxlint` — `defineOxlintConfig({ tsconfigRootDir })`
- `@wesley/quality/eslint` — `defineConfig({ tsconfigRootDir })`
- `@wesley/quality/eslint-rest` — `defineRestConfig({ tsconfigRootDir })`
- `@wesley/quality/prettier` — Prettier config
- `@wesley/quality/react` — effect primitives `useTimeout`, `useEventListener`, `useObjectUrl` (peer: React 19.2 or later)
- `@wesley/quality/stylelint` — Stylelint config. Its property order covers anchor positioning (`position-area`, `position-try-fallbacks`), `text-wrap`, `transition-behavior` and scroll markers (`scroll-target-group`, `:target-current`).
- `@wesley/quality/css-layers` — CSS cascade layer contract plugin
- `@wesley/quality/components` — Atomic Design scaffolding helpers
- `@wesley/quality/story-coverage` — Storybook story coverage helper
- bin `wesley-suppression-audit [paths...]` — checks the suppression policy with inline config off, so a directive cannot hide its own report (for example a trailing `// oxlint-disable-line`). Run it beside Oxlint in `lint`.
- `@wesley/quality/verification-coverage` & bin `wesley-verification-coverage` — PR verification-coverage declaration & Feature Map validator
- `@wesley/quality/fallow` / `fallow-tooling` / `fallow-oxlint` — Fallow preset & plugins

## Custom `wesley/*` rules

- `wesley/class-file`, `wesley/type-file`, `wesley/internal-anchor`, `wesley/explained-suppression`, `wesley/deterministic-tests`, `wesley/no-test-timeout`
- `wesley/no-low-value-comments` — comments may only state contracts, decisions and non-obvious usage. Rejects section dividers, test-step labels, TODO/FIXME/HACK without a linked issue, bare issue numbers, JSDoc types in TypeScript, empty JSDoc tags, commented-out code, comments that repeat the next declaration's name, and comments longer than four lines. Directives and license headers are exempt.
- `wesley/no-raw-effects` — disallows raw `useEffect` and `useLayoutEffect` (named, renamed, `React.*` or destructured from React) in every source file, hooks included. Tests and stories are exempt. See [Effects](#effects).
- `wesley/prefer-promise-with-resolvers` — flags the deferred pattern, where a `new Promise` executor assigns `resolve` or `reject` to an outer binding or property. Use `Promise.withResolvers()`. Executors that settle through a timer, listener or callback stay valid.
- `wesley/prefer-array-copy-methods` — flags `[...items].sort()`, `[...items].reverse()`, `items.slice().sort()` and `items.slice().reverse()`. Use `toSorted()` or `toReversed()`; for a `Set` or other iterable, `Array.from(items).sort()`.
- `wesley/prefer-abort-signal-timeout` — flags an `AbortController` whose only abort is one `setTimeout(() => controller.abort(), ms)` statement and whose only other use is `.signal`. Use `AbortSignal.timeout(ms)`, which aborts with a `TimeoutError`. A manual `abort()`, a `clearTimeout` handle or any other use of the controller keeps it valid.
- `wesley/prefer-text-decoder` — flags `String.fromCharCode(...bytes)`, which overflows the call stack on large inputs. Use `new TextDecoder().decode(bytes)`, or `new TextDecoder('utf-16le').decode(units)` for UTF-16 code units such as a `Uint16Array`. Single code units and `btoa(String.fromCharCode(...bytes))` stay valid.
- `wesley/no-component-imperative-timer` — disallows imperative `setTimeout`/`setInterval`/`requestAnimationFrame`/`requestIdleCallback` in `src/components/**/*.{jsx,tsx}` (dedicated `use*.ts(x)` hooks and tests/stories are exempt)

## Effects

Components and hooks do not call raw `useEffect` or `useLayoutEffect`. Most effects are better removed:

- A value computed from props or state is derived during render. To reset state when an input changes, give the component a `key`.
- Work caused by a user action runs in that action's event handler.
- Data loading belongs in the route loader or the query layer.
- An external store, including a media query, is read with `useSyncExternalStore`.
- Setup tied to a rendered element (focus on mount, `ResizeObserver`, `IntersectionObserver`) goes in a callback ref that returns its cleanup.

What remains goes through a primitive from `@wesley/quality/react`. Each owns its setup and cleanup and calls the latest callback, so inline functions never restart it:

```ts
import { useEventListener, useObjectUrl, useTimeout } from '@wesley/quality/react';

useTimeout(() => setNotice(null), notice ? 4000 : null); // null cancels; a new delay restarts
useEventListener('document', 'keydown', (event) => {
  if (event.key === 'Escape') close(); // event is a KeyboardEvent
});
const src = useObjectUrl(file); // revoked on change and unmount; null until ready
```

`useEventListener` takes `'window'`, `'document'` (resolved in the effect, so server rendering is safe), any `EventTarget`, or `null` to unsubscribe. Event names and event types are inferred for windows, documents, HTML and SVG elements and `MediaQueryList`.

Adopt the rule through the combined presets or the root preset's `react: true` option. Replace any `wesley/no-component-use-effect` directive, which this rule supersedes.

If an effect is truly needed and no primitive fits, such as a third-party widget's imperative lifecycle, suppress the single call with the constraint that forces it. The explained-suppression policy rejects blanket or reasonless directives:

```ts
// oxlint-disable-next-line wesley/no-raw-effects -- the map SDK has no React binding and must be destroyed on unmount
useEffect(() => mountMap(container), [container]);
```

With the full ESLint preset (`@wesley/quality/eslint`), use `// eslint-disable-next-line wesley/no-raw-effects -- <reason>` instead. Do not add both directives: the hybrid ESLint remainder rejects an unused ESLint suppression.

When the same need appears in a second place, add a primitive here instead of a second suppression.

## Releasing

1. Edit source in `src/` and add/update tests in `tests/`.
2. Run `pnpm check` (rebuilds `dist/`, typechecks, lints, formats, runs tests, verifies `dist/` freshness).
3. Bump `"version"` in `package.json`, commit, tag `vX.Y.Z`, and push the tag.
