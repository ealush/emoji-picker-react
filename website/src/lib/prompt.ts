import { isV5Preview } from './release';

export type SourceFile = { name: string; content: string };

/** The integration prompt: what to build, then the files to build it from. */
export function implementationPrompt(
  id: string,
  files: SourceFile[],
  stack?: { label: string; packages: string[]; note?: string },
) {
  const styling = stack
    ? [
        `This is the ${stack.label} implementation; keep that styling approach.`,
        stack.packages.length
          ? `It also needs: ${stack.packages.join(', ')}.`
          : '',
        stack.note ?? '',
        'Render StyledPicker (or the PickerExample with the import the files show). If my app uses another style system, translate the appearance without inventing library APIs or changing structural behavior.',
      ]
        .filter(Boolean)
        .join(' ')
    : 'This is the plain CSS implementation. If my app uses another style system, translate its appearance without inventing library APIs or changing structural behavior. Follow README.md for CSS imports and the PickerExample className.';
  return [
    `Implement the emoji-picker-react v5 picker "${id}" in my application.`,
    isV5Preview
      ? 'First inspect my installed package version and framework. These files require v5; do not assume npm latest is v5. If v5 is unavailable, explain the required preview/local setup before changing dependencies.'
      : 'First inspect my installed package version and framework. These files require emoji-picker-react 5 or later; upgrade it with the existing package manager if needed.',
    'Use the following actual picker files as the implementation reference. Implement ONLY the emoji picker composition they describe: the picker parts, their arrangement, and the picker/panel styles. Do not rebuild any surrounding demo UI — no chat windows, messages, toolbars, dialogs, phones, or other app chrome; none is included below. Wire onEmojiClick to insert the chosen emoji into my app; preserve managed search, keyboard navigation, focus restoration, selection, and accessibility.',
    `${styling} Report setup steps, changed files and verification instructions.`,
    ...files.map((source) => `\n--- ${source.name} ---\n${source.content}`),
  ].join('\n\n');
}
