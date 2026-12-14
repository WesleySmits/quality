import type { Linter } from 'eslint';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import type { DummyRuleMap, OxlintConfig, OxlintGlobals, OxlintOverride } from 'oxlint';

import { defineConfig } from './eslint.ts';
import type { ConfigOptions } from './eslint.ts';
import { eslintRules, jsRules, nativeRules } from './hybrid-rules.ts';

// Oxlint plugins that hold the native rules of each ESLint namespace; core rules need none.
const nativePlugins: Partial<Record<string, 'typescript' | 'react' | 'jsx-a11y'>> = {
  '@typescript-eslint': 'typescript',
  'jsx-a11y': 'jsx-a11y',
  react: 'react',
  'react-hooks': 'react',
};
// Oxlint parses by file extension and reads types through tsgolint, so parser settings do not carry over.
const parserKeys = new Set(['parser', 'parserOptions', 'sourceType', 'ecmaVersion']);
const configKeys = new Set(['name', 'files', 'ignores', 'plugins', 'rules', 'settings', 'languageOptions']);
const categories = ['correctness', 'nursery', 'pedantic', 'perf', 'restriction', 'style', 'suspicious'] as const;

/**
 * Translates the ESLint flat config into an Oxlint config: one override per config object, in the same order
 * and with the same globs, so new files get the rules of their path. `eslintRules` stay with ESLint. ESLint
 * keeps earlier options on a severity-only entry and Oxlint drops them, so such an entry fails instead.
 */
export function defineOxlintConfig(options: ConfigOptions): OxlintConfig {
  const configs = defineConfig(options);
  const live = liveRules(configs);
  const { translate, native, js } = ruleTranslator();
  const settings: Record<string, unknown> = {};
  // Oxlint also lints script blocks in these files, which the ESLint config does not.
  const ignorePatterns = ['**/*.astro', '**/*.svelte', '**/*.vue'];
  const overrides: OxlintOverride[] = [];
  for (const [index, config] of configs.entries()) {
    checkKeys(config);
    const ignores = patterns(config.ignores, 'ignores');
    if (ignores && Object.keys(config).every((key) => key === 'ignores' || key === 'name')) {
      ignorePatterns.push(...ignores);
      continue;
    }

    mergeSettings(settings, config);
    const fileGlobals = globals(config.languageOptions ?? {});
    overrides.push({
      files: patterns(config.files, 'files') ?? ['**/*'],
      ...(ignores && { excludeFiles: ignores }),
      ...(fileGlobals && { globals: fileGlobals }),
      rules: translate(live[index] ?? {}),
    });
  }

  return {
    plugins: [...new Set([...native].flatMap((namespace) => nativePlugins[namespace] ?? []))],
    jsPlugins: [...js].flatMap((namespace) => {
      const plugin = jsRules[namespace];

      return plugin ? [{ name: plugin.alias ?? namespace, specifier: fileURLToPath(plugin.url) }] : [];
    }),
    categories: Object.fromEntries(categories.map((category) => [category, 'off'])),
    options: { typeAware: true, reportUnusedDisableDirectives: 'error', respectEslintDisableDirectives: false },
    settings,
    ignorePatterns,
    overrides,
  };
}

function isOff(entry: Linter.RuleEntry | undefined): boolean {
  return entry === undefined || [0, 'off'].includes(Array.isArray(entry) ? entry[0] : entry);
}

/** The Oxlint rule ID for an enabled ESLint rule. A rule without a recorded decision fails the config. */
function target(rule: string): { id: string; namespace: string; native: boolean } {
  const slash = rule.lastIndexOf('/');
  const [namespace, name] = slash === -1 ? ['eslint', rule] : [rule.slice(0, slash), rule.slice(slash + 1)];
  if (nativeRules[namespace]?.includes(name)) {
    return { id: rule, namespace, native: true };
  }

  const js = jsRules[namespace];
  if (js && (js.rules === 'all' || js.rules.includes(name))) {
    return { id: `${js.alias ?? namespace}/${name}`, namespace, native: false };
  }

  throw new Error(`Record ${rule} as a native or JS rule in @wesley/quality (src/hybrid-rules.ts).`);
}

function patterns(value: unknown, key: string): string[] | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (Array.isArray(value) && value.every((item) => typeof item === 'string' && !item.startsWith('!'))) {
    return value.filter((item) => typeof item === 'string');
  }

  throw new Error(`Oxlint overrides take plain glob lists; ${key} has nested, negated or function patterns.`);
}

function checkKeys(config: Linter.Config): void {
  const unsupported =
    Object.keys(config.languageOptions ?? {}).find((name) => name !== 'globals' && !parserKeys.has(name)) ??
    Object.keys(config).find((key) =>
      key === 'linterOptions'
        ? !isDeepStrictEqual(config.linterOptions, { reportUnusedDisableDirectives: 'error' })
        : !configKeys.has(key),
    );
  if (unsupported) {
    throw new Error(`Oxlint cannot reproduce ${unsupported} in ${config.name ?? 'an unnamed config'}.`);
  }
}

function globalValue(value: Linter.GlobalConf): OxlintGlobals[string] {
  if (value === 'off') {
    return 'off';
  }

  return [true, 'writable', 'writeable'].includes(value) ? 'writable' : 'readonly';
}

function globals({ globals: values = {} }: Linter.LanguageOptions): OxlintGlobals | undefined {
  const entries = Object.entries(values);

  return entries.length > 0
    ? Object.fromEntries(entries.map(([name, value]) => [name, globalValue(value)]))
    : undefined;
}

/** Each object's rules without entries that a later object turns off for every file, as Prettier's does. */
function liveRules(configs: Linter.Config[]): Partial<Linter.RulesRecord>[] {
  const offEverywhere = new Set<string>();
  const enabledLater = new Set<string>();

  return configs
    .toReversed()
    .map(({ files, ignores, rules = {} }) =>
      Object.fromEntries(
        Object.entries(rules).filter(([rule, entry]) => {
          if (isOff(entry)) {
            if (!files && !ignores && !enabledLater.has(rule)) {
              offEverywhere.add(rule);
            }

            return true;
          }

          if (offEverywhere.has(rule)) {
            return false;
          }

          enabledLater.add(rule);

          return true;
        }),
      ),
    )
    .toReversed();
}

/** Translates rule entries in config order, recording which native and JS plugins they need. */
function ruleTranslator(): {
  translate: (rules: Partial<Linter.RulesRecord>) => DummyRuleMap;
  native: Set<string>;
  js: Set<string>;
} {
  const withOptions = new Set<string>();
  const enabled = new Set<string>();
  const native = new Set<string>();
  const js = new Set<string>();
  // ESLint keeps this rule, and an `off` for a rule nothing enabled yet changes nothing.
  const skip = (rule: string, entry: Linter.RuleEntry): boolean =>
    eslintRules.some((name) => name === rule) || (isOff(entry) && !enabled.has(rule));
  const translate = (rules: Partial<Linter.RulesRecord>): DummyRuleMap =>
    Object.fromEntries(
      Object.entries(rules).flatMap(([rule, entry]) => {
        if (!entry || skip(rule, entry)) {
          return [];
        }

        const options = Array.isArray(entry) && entry.length > 1;
        if (!options && !isOff(entry) && withOptions.has(rule)) {
          throw new Error(`Repeat the options of ${rule}: Oxlint drops them on a severity-only override.`);
        }

        const { id, namespace, native: isNative } = target(rule);
        (isNative ? native : js).add(namespace);
        enabled.add(rule);
        if (options) {
          withOptions.add(rule);
        }

        return [[id, entry]];
      }),
    );

  return { translate, native, js };
}

function mergeSettings(settings: Record<string, unknown>, config: Linter.Config): void {
  for (const [key, value] of Object.entries(config.settings ?? {})) {
    if (key in settings && !isDeepStrictEqual(settings[key], value)) {
      throw new Error(`Oxlint settings are global; ${key} differs between config objects.`);
    }

    settings[key] = value;
  }
}
