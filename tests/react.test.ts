import { GlobalRegistrator } from '@happy-dom/global-registrator';
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, mock, test } from 'node:test';
import { act, createElement } from 'react';
import type { FunctionComponent } from 'react';

// React DOM reads the DOM globals when it loads, so register them before importing it.
GlobalRegistrator.register();
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const { createRoot } = await import('react-dom/client');
const { useEventListener, useObjectUrl, useTimeout } = await import('../dist/react.js');

interface Mounted<Props> {
  render(props: Props): void;
  unmount(): void;
}

function mount<Props extends object>(component: FunctionComponent<Props>, props: NoInfer<Props>): Mounted<Props> {
  const root = createRoot(document.createElement('div'));
  const render = (next: Props): void => {
    act(() => {
      root.render(createElement(component, next));
    });
  };

  render(props);

  return {
    render,
    unmount: () => {
      act(() => {
        root.unmount();
      });
    },
  };
}

void describe('useTimeout', () => {
  beforeEach(() => {
    mock.timers.enable({ apis: ['setTimeout'] });
  });
  afterEach(() => {
    mock.timers.reset();
  });

  const Timer: FunctionComponent<{ callback: () => void; delay: number | null }> = ({ callback, delay }) => {
    useTimeout(callback, delay);

    return null;
  };

  void test('runs the latest callback once without restarting on a new callback', () => {
    const first = mock.fn();
    const latest = mock.fn();
    const timer = mount(Timer, { callback: first, delay: 100 });
    mock.timers.tick(60);
    timer.render({ callback: latest, delay: 100 });
    mock.timers.tick(40);
    mock.timers.tick(500);

    assert.equal(first.mock.callCount(), 0);
    assert.equal(latest.mock.callCount(), 1);
    timer.unmount();
  });

  void test('restarts on a new delay, and null or unmount cancel it', () => {
    const callback = mock.fn();
    const timer = mount(Timer, { callback, delay: 100 });
    mock.timers.tick(60);
    timer.render({ callback, delay: 50 });
    mock.timers.tick(40);
    assert.equal(callback.mock.callCount(), 0);
    mock.timers.tick(10);
    assert.equal(callback.mock.callCount(), 1);

    timer.render({ callback, delay: 30 });
    timer.render({ callback, delay: null });
    mock.timers.tick(100);
    timer.render({ callback, delay: 30 });
    timer.unmount();
    mock.timers.tick(100);
    assert.equal(callback.mock.callCount(), 1);
  });
});

void describe('useEventListener', () => {
  const Listener: FunctionComponent<{ target: 'window' | EventTarget | null; listener: (event: Event) => void }> = ({
    target,
    listener,
  }) => {
    useEventListener(target, 'ping', listener);

    return null;
  };

  void test('subscribes once, calls the latest listener and unsubscribes on unmount', () => {
    const target = new EventTarget();
    const add = mock.method(target, 'addEventListener');
    const first = mock.fn();
    const latest = mock.fn();
    const listener = mount(Listener, { target, listener: first });
    listener.render({ target, listener: latest });
    target.dispatchEvent(new Event('ping'));
    listener.unmount();
    target.dispatchEvent(new Event('ping'));

    assert.equal(add.mock.callCount(), 1);
    assert.equal(first.mock.callCount(), 0);
    assert.equal(latest.mock.callCount(), 1);
  });

  void test('resolves the window name in the effect and a null target unsubscribes', () => {
    const listener = mock.fn();
    const mounted = mount(Listener, { target: 'window', listener });
    window.dispatchEvent(new Event('ping'));
    mounted.render({ target: null, listener });
    window.dispatchEvent(new Event('ping'));
    mounted.unmount();

    assert.equal(listener.mock.callCount(), 1);
  });

  void test('infers the event type from the target and name', () => {
    const Typed: FunctionComponent = () => {
      useEventListener('document', 'keydown', (event) => event.key satisfies string);
      useEventListener(window.matchMedia('(min-width: 1px)'), 'change', (event) => event.matches satisfies boolean);
      // @ts-expect-error -- documents emit no ping event, so the typed event names reject it
      useEventListener('document', 'ping', () => undefined);

      return null;
    };

    mount(Typed, {}).unmount();
  });
});

void describe('useObjectUrl', () => {
  const urls: (string | null)[] = [];
  const Preview: FunctionComponent<{ blob: Blob | null }> = ({ blob }) => {
    urls.push(useObjectUrl(blob));

    return null;
  };

  void test('creates a URL per blob and revokes it on change and unmount', () => {
    const create = mock.method(URL, 'createObjectURL', (blob: Blob) => `blob:${String(blob.size)}`);
    const revoke = mock.method(URL, 'revokeObjectURL', () => undefined);
    const preview = mount(Preview, { blob: new Blob(['a']) });
    assert.equal(urls.at(-1), 'blob:1');

    preview.render({ blob: new Blob(['bb']) });
    assert.deepEqual(
      revoke.mock.calls.map(({ arguments: [url] }) => url),
      ['blob:1'],
    );
    assert.equal(urls.at(-1), 'blob:2');
    assert.ok(!urls.slice(urls.lastIndexOf('blob:1') + 1).includes('blob:1'), 'a revoked URL was rendered again');

    preview.render({ blob: null });
    preview.unmount();
    assert.equal(urls.at(-1), null);
    assert.equal(create.mock.callCount(), 2);
    assert.deepEqual(
      revoke.mock.calls.map(({ arguments: [url] }) => url),
      ['blob:1', 'blob:2'],
    );
  });

  void test('never renders a revoked URL when the same blob returns after null', () => {
    let created = 0;
    mock.method(URL, 'createObjectURL', () => `blob:unique-${String((created += 1))}`);
    const blob = new Blob(['a']);
    const preview = mount(Preview, { blob });
    const first = urls.at(-1);
    assert.equal(typeof first, 'string');
    preview.render({ blob: null });
    urls.length = 0;

    preview.render({ blob });
    preview.unmount();
    assert.ok(!urls.includes(first ?? null), 'the revoked first URL was rendered again');
  });
});
