# @wesley/quality

Shared deterministic code-quality presets, custom Oxlint/ESLint/Stylelint rules, and Fallow boundaries across Wesley's TypeScript / React / TanStack repositories.

## License

The [MIT license](LICENSE) covers the original code in this repository, including the code in the `v0.6.2` release. Third-party dependencies retain their own licenses.

## Consumption

Pin a release tag in `package.json`:

```json
{
  "devDependencies": {
    "@wesley/quality": "github:WesleySmits/quality#v0.6.2"
  }
}
```

Compiled ESM JavaScript and `.d.ts` files are committed in `dist/` (and verified by `pnpm check:dist`) so `pnpm`, `bun`, and `npm` consumers require zero build scripts at install time.

### Plain TypeScript and opt-in modules

The plain TypeScript preset is available from v0.5.0. Projects upgrading from v0.4.0 can keep using the combined presets through the existing subpath exports.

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

The existing `/oxlint` and `/eslint` entrypoints retain their combined React + Router defaults; they accept the same flags to turn individual modules off. `/react` continues to provide the existing effect hooks. The React preset runs in one Oxlint or Bun lint pass. It omits unused-prop checking and replaces typed conditional rendering checks with the syntax-based `react/jsx-no-leaked-render` (explicit coercion or ternary). The legacy `/eslint-rest` export remains available to consumers that require both typed checks.

Oxlint 1.90–1.x is supported, with 1.97.0 used for validation. Install the matching `oxlint-tsgolint` version required by your Oxlint release for type-aware linting (1.97.0 requires 7.0.2008 or later). Consumers may use TypeScript 7.0.2: the ESLint-based JS plugins use this package's private TypeScript 6.0.3 dependency, rather than expecting the consumer compiler to expose the old JavaScript compiler API. Native type-aware rules use Oxlint's tsgolint. Oxlint, React, Stylelint and Prettier are optional peers; install the tools and runtimes for the entrypoints you use. The ESLint engine is included for the shared config translation and JS plugins.

### Bun

From v0.6.0, a project on Bun 1.5 can use `bun lint` and `bun fmt` without the `oxlint`, `oxlint-tsgolint` and `prettier` packages. `bun lint` reads the same `oxlint.config.ts`. Keep `node_modules` in `.gitignore`, because `bun lint` otherwise reads the config files inside installed packages.

`bun fmt` reads `prettier.config.js`, so the `/prettier` preset works there too. `generateComponent` from `/components` formats its files when Prettier is installed; without it, run `bun fmt` afterwards.

`/eslint-rest` still needs ESLint, which this package includes.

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

## Readable business logic

A contributor should be able to follow a decision from the public entry point to the rule and the test that protects it. These questions guide code review in projects that use the preset.

- **Can someone who knows the business follow the code?** Use domain verbs for functions and methods. Make units explicit when a mix-up would change the result. Keep the main steps in decision order and use early returns to show which condition wins.
- **Does the abstraction solve a current problem?** Start with a function. When two carriers price the same shipment differently, pass their pricing functions into the same workflow. That is the Strategy pattern. Add a registry or base class only when it solves a problem you can show.
- **Can one rule change in one place?** Keep related modules together in one package until independent consumers or releases justify a split. Keep adapters small. A CLI, an MCP tool and a web form should all call the same operation.
- **Will a change break the right test?** Put the expected outcome in the test name and assert the result at the boundary. Prefer a decision table over a second implementation of the formula.

```ts
interface ShippingLimits {
  maxGrossGrams: number;
  surchargeAboveGrams: number;
}

type ShipmentDecision = 'rejected' | 'surcharge' | 'standard';

export function classifyShipment(grossGrams: number, limits: ShippingLimits): ShipmentDecision {
  if (grossGrams > limits.maxGrossGrams) {
    return 'rejected';
  }

  if (grossGrams > limits.surchargeAboveGrams) {
    return 'surcharge';
  }

  return 'standard';
}
```

Test this example with a 20,000 g surcharge threshold and a 25,000 g maximum. Expect `standard` at 20,000 g, `surcharge` at 20,001 g and 25,000 g, and `rejected` at 25,001 g. Changing `>` to `>=` must break a test.

### Applying the rules

From v0.5.0, both the plain TypeScript and combined presets enable the naming and comment rules below for JavaScript and TypeScript under `src/`, including nested paths such as `apps/shop/src/` and `packages/billing/src/`. Projects pinned to an earlier release keep their current behaviour until they upgrade.

For agent-assisted reviews, point the consuming project's `AGENTS.md` to the “Readable business logic” section of `node_modules/@wesley/quality/README.md`. This keeps the review criteria in sync with the installed preset.

When upgrading, run the project's lint command and review each finding in context. Delete redundant narration, give unclear steps a name and capture important behaviour in a focused test. Use short JSDoc on a declaration when callers need to understand a contract, side effect or failure mode. Keep it current when the contract changes. Converting every comment to JSDoc preserves the same risk of drift.

## Custom `wesley/*` rules

- `wesley/class-file`, `wesley/type-file`, `wesley/internal-anchor`, `wesley/explained-suppression`, `wesley/deterministic-tests`, `wesley/no-test-timeout`
- `wesley/event-handler-method` — requires event listener registrations (`addEventListener`, `on`, `once`, `addListener`, `prependListener`, `prependOnceListener`) and removals (`removeEventListener`, `off`, `removeListener`) to pass a `handle*` / `#handle*` handler reference (or, on registrations, `.bind(...)` on a handler or a single-call arrow wrapper with simple forwarding arguments such as `(event) => { this.#handleKeyDown(event); }` to satisfy `@typescript-eslint/unbound-method`). Inline business logic, fresh inline/bound functions on removals, and non-`handle*` references are rejected; `node:events` `on`/`once` helpers, Drizzle's `index().on(...)` and `unique().on(...)`, DOM `EventListenerObject` (`this` / `{ handleEvent }`), and test files are exempt. Promise `resolve`/`reject` listeners or unrelated `.on(name, fn)` DSLs should either delegate through a `handle*` helper or use a reasoned suppression.
- `wesley/class-handlers-last` — requires `#handle*` and private `handle*` event-handler instance methods (including arrow/function class fields) to sit at the bottom of a class's private-method block, after non-handler private instance methods, aligning cleanly with `@typescript-eslint/member-ordering`.
- `wesley/exports-first` — in function modules (files without a class), requires exported top-level functions and exported function variables to appear before module-private helper functions.
- `wesley/no-generic-function-names` flags the exact names `process`, `execute`, `handleData`, `runAlgorithm` and `resolve` on functions and methods in source. Prefer `processRefund` or `resolveCustomer` when that describes the action. The rule skips calls, callback parameters and members that appear to implement external contracts, such as overrides and explicitly typed objects. It uses syntax, so reviewers still check that the name fits.
- `wesley/no-low-value-comments` rejects ordinary line and block comments in source (`allowOrdinaryComments: false`). License notices and recognised tool directives such as `@vitest-environment` remain valid. Suppressions still need a reason. A project whose own rule requires a marker comment can keep it with `allowedPrefixes`, for example `['primitive:']`. Across all linted files it checks for dividers, test-step labels, untracked tasks, bare issue numbers, commented-out code, redundant descriptions, empty JSDoc tags and repeated types in TypeScript. Keep comments to four content lines. JavaScript JSDoc can be longer to carry types.
- `wesley/no-raw-effects` — disallows raw `useEffect` and `useLayoutEffect` (named, renamed, `React.*` or destructured from React) in every source file, hooks included. Tests and stories are exempt. See [Effects](#effects).
- `wesley/prefer-promise-with-resolvers` — flags the deferred pattern, where a `new Promise` executor assigns `resolve` or `reject` to an outer binding or property. Use `Promise.withResolvers()`. Executors that settle through a timer, listener or callback stay valid.
- `wesley/prefer-array-copy-methods` — flags `[...items].sort()` and `[...items].reverse()`. A `slice()` call can preserve sparse slots or invoke a custom method, so it stays valid. Use `toSorted()` or `toReversed()`; for typed arrays, sets or other iterables, use `Array.from(items).sort()` or `Array.from(items).reverse()` to preserve ordinary array semantics.
- `wesley/prefer-abort-signal-timeout` — flags an `AbortController` whose only abort is one `setTimeout(() => controller.abort(), ms)` statement with an integer literal from 0 to 2,147,483,647 ms and whose only other use is `.signal`. Consider `AbortSignal.timeout(ms)` only when `TimeoutError` is acceptable. Keep the original timer if it must keep the Node.js event loop alive. A manual `abort()`, a `clearTimeout` handle or any other use of the controller keeps it valid.
- `wesley/prefer-text-decoder` — unbounded spreads into `String.fromCharCode` can exceed the argument limit. Use `TextDecoder` only for encoded bytes with a known encoding. For raw UTF-16 code units, use `for (const unit of units) text += String.fromCharCode(unit);`. Fixed array literals and binary strings passed directly to `btoa`, `window.btoa` or `globalThis.btoa` stay valid.
- `wesley/no-component-imperative-timer` — disallows imperative `setTimeout`/`setInterval`/`requestAnimationFrame`/`requestIdleCallback` in `src/components/**/*.{jsx,tsx}` (dedicated `use*.ts(x)` hooks and tests/stories are exempt)

## Layout and blank lines

The shared layout preset enables `curly: ['error', 'all']` and `@stylistic/padding-line-between-statements` in both ESLint and Oxlint to keep blank lines consistent between logical blocks: after directive prologues and imports, between type/interface/enum groups and runtime code, around functions, classes, exports (allowing compact single-line export groups), block-like statements, non-empty `switch` cases (keeping fallthrough cases grouped), and before `return` / `throw`, while keeping TypeScript function overloads attached to their implementations.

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
