# AGENTS.md — @wesley/quality

Single source of truth for Wesley's shared lint, formatting, CSS layer, and Fallow presets.

## Rules

- Apply the [readability review questions](README.md#readable-business-logic) to changes here. Keep the guidance in the shipped README so consuming projects can use the same criteria.
- Source lives in `src/*.ts`. Compiled output in `dist/` is committed so git-tagged installs work under `pnpm`, `bun`, and `npm` without install-time build scripts.
- Every new custom rule or preset change must include positive and negative tests in `tests/`.
- Run `pnpm check` before committing (`build`, `typecheck`, `lint`, `format:check`, `test`, `check:dist`).
- Tag releases semantically (`v0.1.0`, `v0.2.0`, ...) after `pnpm check` passes.
