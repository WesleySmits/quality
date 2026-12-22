import { RuleTester } from 'eslint';
import { describe, it } from 'node:test';
import tseslint from 'typescript-eslint';

import { classHandlersLast } from '../dist/class-handlers-last.js';
import { eventHandlerMethod } from '../dist/event-handler-method.js';
import { exportsFirst } from '../dist/exports-first.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } });

tester.run('event-handler-method', eventHandlerMethod, {
  valid: [
    'target.addEventListener("click", handleClick);',
    'target.addEventListener(type, handle);',
    'target.addEventListener("keydown", this.#handleKeyDown);',
    'target.addEventListener("keydown", this.handleKeyDown);',
    'target.addEventListener("keydown", controller.handleKeyDown);',
    'target.addEventListener("keydown", this["handleKeyDown"]);',
    'target.addEventListener("keydown", this.#handleKeyDown.bind(this));',
    'target.addEventListener("click", handleClick.bind(null));',
    'target.addEventListener("keydown", (event) => { this.#handleKeyDown(event); });',
    'target.addEventListener("keydown", (event) => this.#handleKeyDown(event));',
    'target.addEventListener("keydown", (event) => { return this.#handleKeyDown(event); });',
    'target.addEventListener("submit", (event) => { void this.#handleSubmit(event); });',
    'target.addEventListener("submit", (event) => void this.#handleSubmit(event));',
    'target.addEventListener("submit", async (event) => { await this.#handleSubmit(event); });',
    'target.addEventListener("click", (event) => { this.#handleItemClick(item.id, event); });',
    'target.addEventListener("keydown", (event) => { this.#handleKeyDown?.(event); });',
    'target.addEventListener("keydown", function (event) { handleKeyDown(event); });',
    'target.addEventListener("click", (...args) => { this.#handleClick(...args); });',
    'target.addEventListener("click", handleClick<Event>);',
    'target.addEventListener("click", active ? handleActive : null);',
    'target.addEventListener("click", active ? handleActive : undefined);',
    'target.addEventListener("click", this);',
    'target.removeEventListener("click", this);',
    'target.addEventListener("click", { handleEvent: handleClick });',
    'target.addEventListener("click", { handleEvent: (event) => { this.#handleClick(event); } });',
    'import events from "node:events"; await events.once(emitter, eventName);',
    'import * as events from "events"; events.on(emitter, eventName);',
    'emitter.on("data", handleData);',
    'emitter.once("close", (code) => { this.#handleClose(code); });',
    'emitter.addListener("message", this.#handleMessage);',
    'emitter.prependListener("error", handleError);',
    'emitter.prependOnceListener("open", () => handleOpen());',
    'target.removeEventListener("keydown", this.#handleKeyDown);',
    'target.removeEventListener("click", handleClick);',
    'emitter.off("data", handleData);',
    'emitter.off("data");',
    'emitter.removeListener("data", this.#handleData);',
    'target?.addEventListener("click", handleClick);',
    'target.addEventListener("click", handleClick as EventListener);',
    'target.addEventListener("click", active ? handleActive : handleIdle);',
    'target.addEventListener("click", null);',
    // Non-event callbacks and query builders must not false-positive.
    'items.map((item) => item * 2);',
    'promise.then((value) => processValue(value));',
    'setTimeout(() => tick(), 100);',
    'useEventListener("document", "keydown", (event) => { if (event.key === "Escape") close(); });',
    'join.on("users.id", "=", "posts.user_id");',
    'import { index } from "drizzle-orm/pg-core"; index().on(table.personId, table.type);',
    'import * as pg from "drizzle-orm/pg-core"; pg.index().on(table.personId, table.type);',
    'import { uniqueIndex as uniq } from "drizzle-orm/sqlite-core"; uniq("name").on(table.a, table.b).where(active);',
  ],
  invalid: [
    {
      code: 'import { index } from "./emitters"; index().on("data", onData);',
      errors: [{ messageId: 'invalidName', data: { method: 'on' } }],
    },
    {
      code: 'import { index } from "drizzle-orm/pg-core"; emitter.on("data", index);',
      errors: [{ messageId: 'invalidName', data: { method: 'on' } }],
    },
    {
      code: 'target.addEventListener("click", (event) => { count += 1; void event; });',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("submit", (event) => { event.preventDefault(); this.#handleSubmit(event); });',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("keydown", (event) => { if (event.key === "Escape") { this.#handleEscape(event); } });',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("click", () => {});',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("click", function handleClick() { count += 1; });',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("keydown", function (event) { this.#handleKeyDown(event); });',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("keydown", function* (event) { handleKeyDown(event); });',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("click", (event) => handleClick(event.preventDefault(), ++clicks, event));',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("click", (event) => handleClick(items.filter((i) => i.on), event));',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("click", { handleEvent() { count += 1; } });',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("keydown", (event) => { this.#onKeyDown(event); });',
      errors: [{ messageId: 'inlineLogic', data: { method: 'addEventListener' } }],
    },
    {
      code: 'emitter.on("data", (chunk) => processChunk(chunk));',
      errors: [{ messageId: 'inlineLogic', data: { method: 'on' } }],
    },
    {
      code: 'emitter.once("close", (event) => { this.#handler(event); });',
      errors: [{ messageId: 'inlineLogic', data: { method: 'once' } }],
    },
    {
      code: 'target.addEventListener("click", onClick);',
      errors: [{ messageId: 'invalidName', data: { method: 'addEventListener' } }],
    },
    {
      code: 'emitter.on("data", handler);',
      errors: [{ messageId: 'invalidName', data: { method: 'on' } }],
    },
    {
      code: 'target.addEventListener("keydown", this.#onKeyDown);',
      errors: [{ messageId: 'invalidName', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("keydown", this.#onKeyDown.bind(this));',
      errors: [{ messageId: 'invalidName', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.addEventListener("click", createListener());',
      errors: [{ messageId: 'invalidName', data: { method: 'addEventListener' } }],
    },
    {
      code: 'target.removeEventListener("keydown", (event) => { this.#handleKeyDown(event); });',
      errors: [{ messageId: 'inlineRemoval', data: { method: 'removeEventListener' } }],
    },
    {
      code: 'target.removeEventListener("keydown", this.#handleKeyDown.bind(this));',
      errors: [{ messageId: 'inlineRemoval', data: { method: 'removeEventListener' } }],
    },
    {
      code: 'target.removeEventListener("click", active ? handleClick.bind(this) : null);',
      errors: [{ messageId: 'inlineRemoval', data: { method: 'removeEventListener' } }],
    },
    {
      code: 'target.removeEventListener("click", { handleEvent: handleClick });',
      errors: [{ messageId: 'inlineRemoval', data: { method: 'removeEventListener' } }],
    },
    {
      code: 'emitter.off("data", handleData.bind(null));',
      errors: [{ messageId: 'inlineRemoval', data: { method: 'off' } }],
    },
    {
      code: 'emitter.removeListener("data", this.#handleData.bind(this));',
      errors: [{ messageId: 'inlineRemoval', data: { method: 'removeListener' } }],
    },
    {
      code: 'emitter.off("data", () => {});',
      errors: [{ messageId: 'inlineRemoval', data: { method: 'off' } }],
    },
    {
      code: 'target.removeEventListener("keydown", onKeyDown);',
      errors: [{ messageId: 'invalidName', data: { method: 'removeEventListener' } }],
    },
    {
      code: 'emitter.off("data", onData);',
      errors: [{ messageId: 'invalidName', data: { method: 'off' } }],
    },
    {
      code: 'target.addEventListener("click", active ? handleActive : onIdle);',
      errors: [{ messageId: 'invalidName', data: { method: 'addEventListener' } }],
    },
  ],
});

tester.run('class-handlers-last', classHandlersLast, {
  valid: [
    'class Panel { #reset() {} #handleClick() {} #handleKeyDown() {} }',
    'class Panel { private reset() {} private handleClick() {} }',
    'class Panel { #reset() {} private format() {} #handleClick() {} private handleKeyDown() {} }',
    [
      'class Panel {',
      '  static #handleGlobal() {}',
      '  #handleCount = 0;',
      '  public constructor() {}',
      '  public handlePublic() {}',
      '  protected handleProtected() {}',
      '  get #handleState() { return true; }',
      '  #handlerRegistry() {}',
      '  #reset() {}',
      '  readonly #handleArrow = () => {};',
      '  #handleKeyDown() {}',
      '}',
    ].join('\n'),
    'const Panel = class { #reset() {} #handleClick() {} };',
    [
      'class Panel {',
      '  #reset(x: string): void;',
      '  #reset(x: string | number): void {}',
      '  #handleClick(): void {}',
      '}',
    ].join('\n'),
  ],
  invalid: [
    {
      code: 'class Panel { #handleKeyDown() {} #reset() {} }',
      errors: [{ messageId: 'handlersLast', data: { method: '#reset', handler: '#handleKeyDown' } }],
    },
    {
      code: 'class Panel { private handleClick() {} private reset() {} }',
      errors: [{ messageId: 'handlersLast', data: { method: 'reset', handler: 'handleClick' } }],
    },
    {
      code: 'class Panel { #handleKeyDown() {} private reset() {} }',
      errors: [{ messageId: 'handlersLast', data: { method: 'reset', handler: '#handleKeyDown' } }],
    },
    {
      code: 'class Panel { private handleClick() {} #reset() {} }',
      errors: [{ messageId: 'handlersLast', data: { method: '#reset', handler: 'handleClick' } }],
    },
    {
      code: 'class Panel { #handleA() {} #helper() {} #handleB() {} }',
      errors: [{ messageId: 'handlersLast', data: { method: '#helper', handler: '#handleA' } }],
    },
    {
      code: 'class Panel { #handleA() {} #helper1() {} #helper2() {} }',
      errors: [
        { messageId: 'handlersLast', data: { method: '#helper1', handler: '#handleA' } },
        { messageId: 'handlersLast', data: { method: '#helper2', handler: '#handleA' } },
      ],
    },
    {
      code: 'const Panel = class { #handleClick() {} #reset() {} };',
      errors: [{ messageId: 'handlersLast', data: { method: '#reset', handler: '#handleClick' } }],
    },
    {
      code: [
        'class Panel {',
        '  #handleClick(): void {}',
        '  #reset(x: string): void;',
        '  #reset(x: string | number): void {}',
        '}',
      ].join('\n'),
      errors: [{ messageId: 'handlersLast', data: { method: '#reset', handler: '#handleClick' } }],
    },
    {
      code: 'class Panel { private ["handleClick"]() {} private reset() {} }',
      errors: [{ messageId: 'handlersLast', data: { method: 'reset', handler: 'handleClick' } }],
    },
    {
      code: 'class Panel { readonly #handleClick = () => {}; #reset() {} }',
      errors: [{ messageId: 'handlersLast', data: { method: '#reset', handler: '#handleClick' } }],
    },
  ],
});

tester.run('exports-first', exportsFirst, {
  valid: [
    'export function run() { return helper(); } function helper() { return 1; }',
    'export const run = () => helper(); const helper = () => 1;',
    'export default function run() { return helper(); } function helper() { return 1; }',
    'export default () => helper(); const helper = () => 1;',
    'type Value = number; const limit = 3; export function run(): Value { return limit; } function helper() {}',
    'function onlyHelper() {} const anotherHelper = () => 1;',
    'function helper() { return 1; } export const config = { run: helper };',
    'class Worker {} function helper() {} export function ignoredInClassModule() {}',
    'export function parse(v: string): number; export function parse(v: string | number): number { return Number(v); } function helper() {}',
    'function publicApi() { return helper(); } function helper() { return 1; } export { publicApi };',
    'const first = () => 1; export function second() { return helper(); } function helper() { return first(); } export { first };',
    'function main() { return helper(); } function helper() { return 1; } export default main;',
    'declare function external(): void; export function run() { external(); }',
  ],
  invalid: [
    {
      code: 'function helper() { return 1; } export function run() { return helper(); }',
      errors: [{ messageId: 'exportsFirst', data: { name: 'run', helper: 'helper' } }],
    },
    {
      code: 'const helper = () => 1; export const run = () => helper();',
      errors: [{ messageId: 'exportsFirst', data: { name: 'run', helper: 'helper' } }],
    },
    {
      code: 'function helper() { return 1; } export const run = () => helper();',
      errors: [{ messageId: 'exportsFirst', data: { name: 'run', helper: 'helper' } }],
    },
    {
      code: 'const helper = function () { return 1; }; export function run() { return helper(); }',
      errors: [{ messageId: 'exportsFirst', data: { name: 'run', helper: 'helper' } }],
    },
    {
      code: 'function helper() { return 1; } export default function main() { return helper(); }',
      errors: [{ messageId: 'exportsFirst', data: { name: 'main', helper: 'helper' } }],
    },
    {
      code: 'function helper() { return 1; } export default () => helper();',
      errors: [{ messageId: 'defaultExportFirst', data: { helper: 'helper' } }],
    },
    {
      code: 'function helper() { return 1; } export default function () { return helper(); }',
      errors: [{ messageId: 'defaultExportFirst', data: { helper: 'helper' } }],
    },
    {
      code: 'export function a() {} function helper() {} export function b() {}',
      errors: [{ messageId: 'exportsFirst', data: { name: 'b', helper: 'helper' } }],
    },
    {
      code: 'function helper() { return 1; } function publicApi() { return helper(); } export { publicApi };',
      errors: [{ messageId: 'exportsFirst', data: { name: 'publicApi', helper: 'helper' } }],
    },
    {
      code: 'function helper() { return 1; } function main() { return helper(); } export default main;',
      errors: [{ messageId: 'exportsFirst', data: { name: 'main', helper: 'helper' } }],
    },
    {
      code: 'function helper() {} export function parse(v: string): number; export function parse(v: string | number): number { return Number(v); }',
      errors: [{ messageId: 'exportsFirst', data: { name: 'parse', helper: 'helper' } }],
    },
    {
      code: 'const helper = () => 1; export const run = (() => helper()) satisfies () => number;',
      errors: [{ messageId: 'exportsFirst', data: { name: 'run', helper: 'helper' } }],
    },
  ],
});
