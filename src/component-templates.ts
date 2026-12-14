// Neutral starting files. They must pass the repository's ESLint, Stylelint and Prettier checks unchanged;
// integration/component-generation.test.ts checks them in place. Copy arrives through `children`, so presentation holds no literals.

const layers: Record<string, { title: string; cssLayer: 'components' | 'app'; fullscreen: boolean }> = {
  atoms: { title: 'Atoms', cssLayer: 'components', fullscreen: false },
  molecules: { title: 'Molecules', cssLayer: 'components', fullscreen: false },
  organisms: { title: 'Organisms', cssLayer: 'components', fullscreen: false },
  templates: { title: 'Templates', cssLayer: 'app', fullscreen: true },
  pages: { title: 'Pages', cssLayer: 'app', fullscreen: true },
};

export const componentLayers = Object.keys(layers);

export function componentTemplates(name: string, layer: string): Record<string, string> {
  const settings = layers[layer];
  if (!settings) {
    throw new Error(`Unknown component layer: ${layer}`);
  }

  const { title, cssLayer, fullscreen } = settings;
  const parameters = fullscreen ? "\n  parameters: { layout: 'fullscreen' }," : '';
  const storyComponent = ['Default', 'Meta', 'Story', 'StoryObj'].includes(name) ? `${name}Component` : name;
  const storyImport = name === storyComponent ? name : `${name} as ${storyComponent}`;
  const childrenType = name === 'ReactNode' ? 'ComponentChildren' : 'ReactNode';
  const childrenImport = name === 'ReactNode' ? 'ReactNode as ComponentChildren' : 'ReactNode';

  return {
    [`${name}.tsx`]: `import type { ${childrenImport} } from 'react';

import styles from './${name}.module.css';

export function ${name}({ children }: Readonly<{ children: ${childrenType} }>) {
  return <div className={styles.root}>{children}</div>;
}
`,
    [`${name}.module.css`]: `@layer ${cssLayer} {
  .root {
    display: block;
  }
}
`,
    [`${name}.stories.tsx`]: `import type { Meta, StoryObj } from '@storybook/react-vite';

import { ${storyImport} } from './${name}';

const meta = {
  title: '${title}/${name}',
  component: ${storyComponent},
  tags: ['autodocs'],${parameters}
  args: { children: '${name} content' },
} satisfies Meta<typeof ${storyComponent}>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};
`,
  };
}
