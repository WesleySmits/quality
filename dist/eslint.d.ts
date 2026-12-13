import type { Linter } from 'eslint';
export interface ConfigOptions {
    tsconfigRootDir: string;
    react?: boolean;
    tanstackRouter?: boolean;
}
/** Legacy ESLint consumers keep the combined preset unless they explicitly select modules. */
export declare function defineConfig({ tsconfigRootDir, react: withReact, tanstackRouter, }: ConfigOptions): Linter.Config[];
