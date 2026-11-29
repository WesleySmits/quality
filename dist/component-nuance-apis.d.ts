import type { TypedRule } from './rule.types.ts';
/**
 * UI components under `src/components/` should derive values during render, respond in event
 * handlers, or isolate external-system synchronization in a dedicated `use*.ts(x)` hook file.
 */
export declare const noComponentUseEffect: TypedRule<'useEffect'>;
/**
 * Imperative browser timers inside presentation components frequently leak or encode fragile
 * timing assumptions. Use CSS transitions/events or encapsulate setup/cleanup in a `use*.ts` hook.
 */
export declare const noComponentImperativeTimer: TypedRule<'timer'>;
