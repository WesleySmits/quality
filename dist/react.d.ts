/** `'window'` and `'document'` resolve inside the effect, so server rendering never touches the globals. */
export type ListenerTarget = 'window' | 'document' | EventTarget;
/** Unions of target kinds fall back to plain Event. */
type EventMapOf<Target> = [Target] extends ['window' | Window] ? WindowEventMap : [Target] extends ['document' | Document] ? DocumentEventMap : [Target] extends [HTMLElement] ? HTMLElementEventMap : [Target] extends [SVGElement] ? SVGElementEventMap : [Target] extends [MediaQueryList] ? MediaQueryListEventMap : never;
/** Known event names for typed targets; any name for a plain EventTarget. */
export type EventName<Target extends ListenerTarget> = [EventMapOf<Target>] extends [never] ? string : keyof EventMapOf<Target> & string;
export type EventOf<Target extends ListenerTarget, Type extends string> = [EventMapOf<Target>] extends [never] ? Event : Type extends keyof EventMapOf<Target> ? EventMapOf<Target>[Type] : Event;
/**
 * Calls `callback` once, `delay` milliseconds after the delay is set. A new delay restarts the timer and
 * `null` cancels it. The latest callback runs, so passing an inline function does not restart the timer.
 */
export declare function useTimeout(callback: () => void, delay: number | null): void;
/**
 * Subscribes `listener` to `type` on `target` while mounted; `null` unsubscribes. The listener always sees
 * the latest props, so passing an inline function does not resubscribe. For an element you render, prefer
 * a callback ref that returns its cleanup.
 */
export declare function useEventListener<Target extends ListenerTarget, Type extends EventName<Target>>(target: Target | null, type: Type, listener: (event: EventOf<Target, Type>) => void): void;
/**
 * An object URL for `blob`, revoked when the blob changes or the component unmounts. It is `null` for a
 * `null` blob and during the render before the URL exists, so a revoked URL never reaches the DOM.
 */
export declare function useObjectUrl(blob: Blob | null): string | null;
export {};
