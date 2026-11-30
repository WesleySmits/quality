// The only module allowed to call raw useEffect: each primitive owns its setup, cleanup and latest callback.
import { useEffect, useEffectEvent, useState } from 'react';

/** `'window'` and `'document'` resolve inside the effect, so server rendering never touches the globals. */
export type ListenerTarget = 'window' | 'document' | EventTarget;

// Not distributive: a union of targets falls back to plain events.
type EventMapOf<Target> = [Target] extends ['window' | Window]
  ? WindowEventMap
  : [Target] extends ['document' | Document]
    ? DocumentEventMap
    : [Target] extends [HTMLElement]
      ? HTMLElementEventMap
      : [Target] extends [SVGElement]
        ? SVGElementEventMap
        : [Target] extends [MediaQueryList]
          ? MediaQueryListEventMap
          : never;

/** Known event names for typed targets; any name for a plain EventTarget. */
export type EventName<Target extends ListenerTarget> = [EventMapOf<Target>] extends [never]
  ? string
  : keyof EventMapOf<Target> & string;

export type EventOf<Target extends ListenerTarget, Type extends string> = [EventMapOf<Target>] extends [never]
  ? Event
  : Type extends keyof EventMapOf<Target>
    ? EventMapOf<Target>[Type]
    : Event;

function resolveTarget(target: ListenerTarget): EventTarget {
  if (target === 'window') {
    return window;
  }

  return target === 'document' ? document : target;
}

/**
 * Calls `callback` once, `delay` milliseconds after the delay is set. A new delay restarts the timer and
 * `null` cancels it. The latest callback runs, so passing an inline function does not restart the timer.
 */
export function useTimeout(callback: () => void, delay: number | null): void {
  const onTimeout = useEffectEvent(callback);
  useEffect(() => {
    if (delay === null) {
      return undefined;
    }

    const id = setTimeout(() => {
      onTimeout();
    }, delay);

    return () => {
      clearTimeout(id);
    };
  }, [delay]);
}

/**
 * Subscribes `listener` to `type` on `target` while mounted; `null` unsubscribes. The listener always sees
 * the latest props, so passing an inline function does not resubscribe. For an element you render, prefer
 * a callback ref that returns its cleanup.
 */
export function useEventListener<Target extends ListenerTarget, Type extends EventName<Target>>(
  target: Target | null,
  type: Type,
  listener: (event: EventOf<Target, Type>) => void,
): void;
export function useEventListener(target: ListenerTarget | null, type: string, listener: (event: Event) => void): void {
  const onEvent = useEffectEvent(listener);
  useEffect(() => {
    if (target === null) {
      return undefined;
    }

    const eventTarget = resolveTarget(target);
    const handle = (event: Event): void => {
      onEvent(event);
    };

    eventTarget.addEventListener(type, handle);

    return () => {
      eventTarget.removeEventListener(type, handle);
    };
  }, [target, type]);
}

/**
 * An object URL for `blob`, revoked when the blob changes or the component unmounts. It is `null` for a
 * `null` blob and during the render before the URL exists, so a revoked URL never reaches the DOM.
 */
export function useObjectUrl(blob: Blob | null): string | null {
  const [entry, setEntry] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    if (blob === null) {
      // Forget the revoked URL so a later return to the same blob cannot render it.
      setEntry(null);

      return undefined;
    }

    const url = URL.createObjectURL(blob);
    setEntry({ blob, url });

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [blob]);

  return entry?.blob === blob ? entry.url : null;
}
