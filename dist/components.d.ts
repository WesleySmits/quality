export { componentLayers } from './component-templates.ts';
/**
 * Creates `<componentsDir>/<layer>/<name>/` with the component, CSS Module and typed story.
 * Never overwrites, and never creates a missing components or layer directory.
 */
export declare function generateComponent({ componentsDir, layer, name, }: {
    componentsDir: string;
    layer: string;
    name: string;
}): Promise<string[]>;
