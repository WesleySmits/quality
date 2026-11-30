// The only module allowed to call raw useEffect: each primitive owns its setup, cleanup and latest callback.
import { useEffect, useEffectEvent, useState } from 'react';
function resolveTarget(target) {
    if (target === 'window') {
        return window;
    }
    return target === 'document' ? document : target;
}
/**
 * Calls `callback` once, `delay` milliseconds after the delay is set. A new delay restarts the timer and
 * `null` cancels it. The latest callback runs, so passing an inline function does not restart the timer.
 */
export function useTimeout(callback, delay) {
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
export function useEventListener(target, type, listener) {
    const onEvent = useEffectEvent(listener);
    useEffect(() => {
        if (target === null) {
            return undefined;
        }
        const eventTarget = resolveTarget(target);
        const handle = (event) => {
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
export function useObjectUrl(blob) {
    const [entry, setEntry] = useState(null);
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
