import { isHandlerName, type ListenerProblem } from './event-handler-checks.ts';
import type { TypedRule } from './rule.types.ts';
export { isHandlerName };
/**
 * Event listener registrations and removals must reference a dedicated `handle*` / `#handle*`
 * function or method rather than embedding inline business logic. A single-call delegation
 * wrapper is allowed on registrations so class methods satisfy `@typescript-eslint/unbound-method`.
 */
export declare const eventHandlerMethod: TypedRule<ListenerProblem>;
