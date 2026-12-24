// The copyable source of one design in each of the seven styling stacks, as
// the website offers it. The styles come from recipeStacks.mts, the same code
// that writes the screenshot-tested stories.
import { stackStyles } from './recipeStacks.mjs';

export type StackSource = {
  id: string;
  label: string;
  /** Packages to add next to emoji-picker-react. */
  packages: string[];
  note?: string;
  files: Array<{ name: string; content: string }>;
};

type Input = {
  rootClass: string;
  defaultPicker: boolean;
  picker: string;
  css: string;
  moduleCss: string;
  panelCss?: string;
};

export function websiteStacks(input: Input): StackSource[] {
  const { rootClass, defaultPicker, css, panelCss } = input;
  const styles = stackStyles(css, rootClass);
  const picker = { name: 'emoji-picker.tsx', content: input.picker };
  const panel =
    panelCss === undefined ? [] : [{ name: 'panel.css', content: panelCss }];

  // What every variant styles: the primitives root, or the default picker.
  const root = defaultPicker ? 'RecipePicker' : 'Picker.Root';
  const rootImport = defaultPicker
    ? `import EmojiPicker from 'emoji-picker-react';`
    : `import * as Picker from 'emoji-picker-react/primitives';`;
  const rootDefinition = defaultPicker
    ? `
// Styling libraries own their object-valued theme. Use colorScheme for the picker.
function RecipePicker({ theme, ...props }: Omit<React.ComponentProps<typeof EmojiPicker>, 'theme'> & { theme?: unknown }) {
  void theme;
  return <EmojiPicker {...props} />;
}
`
    : '';

  const wrapper = (imports: string, body: string) =>
    `'use client';\n\n${imports}\nimport React from 'react';\n${rootImport}\n\nimport { PickerExample, type PickerExampleProps } from './emoji-picker';\n${rootDefinition}\n${body}`;

  const styledUsage = `
export function StyledPicker(props: Omit<PickerExampleProps, 'Root'>) {
  return <PickerExample {...props} Root={StyledRoot} />;
}
`;
  const cssInJs = (
    id: string,
    label: string,
    packages: string[],
    source: string,
  ) => ({
    id,
    label,
    packages,
    files: [{ name: 'styled-picker.tsx', content: source }, picker, ...panel],
  });

  // Tailwind utilities must win over the picker's own styles, so the picker's
  // CSS goes into a cascade layer ordered before Tailwind's.
  const layered = `const LayeredRoot = (props: React.ComponentProps<typeof ${root}>) => (
  <${root} cssLayer="epr" {...props} />
);
`;
  const layerNote =
    'Declare the layer order before Tailwind in your global CSS: @layer theme, base, epr, components, utilities;';

  return [
    {
      id: 'css',
      label: 'CSS',
      packages: [],
      files: [
        picker,
        ...panel,
        { name: 'picker.css', content: css },
        {
          name: 'usage.tsx',
          content: `'use client';\n\nimport './picker.css';\nimport { PickerExample, type PickerExampleProps } from './emoji-picker';\n\nexport function StyledPicker(props: Omit<PickerExampleProps, 'className'>) {\n  return <PickerExample {...props} className="${rootClass}" />;\n}\n`,
        },
      ],
    },
    {
      id: 'css-modules',
      label: 'CSS Modules',
      packages: [],
      files: [
        {
          name: 'styled-picker.tsx',
          content: `'use client';\n\nimport styles from './picker.module.css';\nimport { PickerExample, type PickerExampleProps } from './emoji-picker';\n\nexport function StyledPicker(props: Omit<PickerExampleProps, 'className'>) {\n  return <PickerExample {...props} className={styles.picker} />;\n}\n`,
        },
        picker,
        ...panel,
        { name: 'picker.module.css', content: input.moduleCss },
      ],
    },
    cssInJs(
      'emotion',
      'Emotion',
      ['@emotion/react', '@emotion/styled'],
      wrapper(
        `import styled from '@emotion/styled';`,
        `const StyledRoot = styled(${root})\`\n${styles.template}\n\`;\n${styledUsage}`,
      ),
    ),
    cssInJs(
      'styled-components',
      'styled-components',
      ['styled-components'],
      wrapper(
        `import styled from 'styled-components';`,
        `const StyledRoot = styled(${root})\`\n${styles.template}\n\`;\n${styledUsage}`,
      ),
    ),
    cssInJs(
      'mui',
      'MUI',
      ['@mui/material', '@emotion/react', '@emotion/styled'],
      wrapper(
        `import { styled } from '@mui/material/styles';`,
        `const StyledRoot = styled(${root})({\n${styles.object}\n});\n${styledUsage}`,
      ),
    ),
    {
      id: 'tailwind',
      label: 'Tailwind',
      packages: [],
      note: `Tailwind v4. ${layerNote}`,
      files: [
        {
          name: 'styled-picker.tsx',
          content: wrapper(
            '',
            `${layered}
const classes = ${styles.tailwind};

export function StyledPicker(props: Omit<PickerExampleProps, 'Root' | 'className'>) {
  return <PickerExample {...props} Root={LayeredRoot} className={classes} />;
}
`,
          ),
        },
        picker,
        ...panel,
      ],
    },
    {
      id: 'shadcn',
      label: 'shadcn/ui',
      packages: [],
      note: `An existing shadcn/ui project with Tailwind v4. ${layerNote}`,
      files: [
        {
          name: 'styled-picker.tsx',
          content: wrapper(
            '',
            `${layered}
// The design's palette as shadcn theme variables. Move these into your
// globals.css to follow your theme instead.
const theme = ${styles.shadcnTheme} as React.CSSProperties;

const classes = ${styles.shadcn};

export function StyledPicker(props: Omit<PickerExampleProps, 'Root' | 'className'>) {
  return (
    // display: contents, so the theme scope adds no box.
    <div style={{ display: 'contents', ...theme }}>
      <PickerExample {...props} Root={LayeredRoot} className={classes} />
    </div>
  );
}
`,
          ),
        },
        picker,
        ...panel,
      ],
    },
  ].map((stack) => ({
    ...stack,
    files: stack.files.map((file) => ({
      ...file,
      content: file.content.replace(/\n{3,}/g, '\n\n'),
    })),
  }));
}
