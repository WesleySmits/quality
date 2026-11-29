import type { TypedRule } from './rule.types.ts';
/**
 * Application code navigates within the app through TanStack Router's typed
 * `<Link to>`. A raw `<a>` remains valid for external, hash, file and
 * `download` targets, and for dynamic values that lint cannot classify.
 */
export declare const internalAnchor: TypedRule<'route'>;
