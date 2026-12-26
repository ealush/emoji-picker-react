import * as React from 'react';
import { useState } from 'react';

import styles from '@/styles/Home.module.css';

import { CopyButton } from './CopyButton';
import { REPO } from './Header';

const PATHS = [
  {
    name: 'Ready made',
    text: 'The complete picker. Theme it with colorScheme and CSS variables.',
    install: 'npm install emoji-picker-react',
    code: `import EmojiPicker from 'emoji-picker-react';

export function App() {
  return (
    <EmojiPicker
      colorScheme="auto"
      onEmojiClick={({ emoji }) => console.log(emoji)}
    />
  );
}`,
  },
  {
    name: 'shadcn/ui',
    text: 'Copies a component into your project that uses your theme’s tokens.',
    install:
      'npx shadcn@latest add popover https://ealush.com/emoji-picker-react/r/emoji-picker.json',
    more: [
      ['emoji-reactions', 'A reaction bar that expands into the full picker.'],
      ['emoji-autocomplete', 'A textarea with :name suggestions.'],
      ['emoji-composer', 'A message box with suggestions and a picker button.'],
    ],
    code: `import { EmojiPicker } from '@/components/ui/emoji-picker';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

export function EmojiButton() {
  return (
    <Popover>
      <PopoverTrigger>😀</PopoverTrigger>
      <PopoverContent className="w-auto p-0">
        <EmojiPicker onEmojiClick={({ emoji }) => console.log(emoji)} />
      </PopoverContent>
    </Popover>
  );
}`,
  },
  {
    name: 'Your own parts',
    text: 'Your layout and components. The picker keeps search, focus and ARIA.',
    install: 'npm install emoji-picker-react',
    code: `import * as Picker from 'emoji-picker-react/primitives';

export function MyPicker() {
  return (
    <Picker.Root
      style={{ height: 400 }}
      onEmojiClick={({ emoji }) => console.log(emoji)}
    >
      <Picker.SearchInput className="my-input" />
      <Picker.CategoryNav />
      <Picker.Viewport>
        <Picker.Loading />
        <Picker.List />
        <Picker.Empty>Nothing found</Picker.Empty>
      </Picker.Viewport>
    </Picker.Root>
  );
}`,
  },
  {
    name: 'Without React',
    text: 'Search and look up emojis on a server, in a worker or a CLI.',
    install: 'npm install emoji-picker-react',
    code: `import { searchEmojis, getEmojiByUnified } from 'emoji-picker-react/data';

searchEmojis('happy face');   // every word, any order
getEmojiByUnified('1f389');   // { emoji: '🎉', name: 'party popper', … }`,
  },
];

const DOCS = [
  ['Props', 'PROPS.md', 'Every option of the ready-made picker'],
  [
    'Styling',
    'docs/v5/STYLING.md',
    'CSS variables, unstyled mode, Tailwind, CSS-in-JS',
  ],
  ['Primitives', 'docs/v5/PRIMITIVES.md', 'Compose the parts yourself'],
  [
    'Moving from Emoji Mart',
    'docs/v5/MIGRATING_FROM_EMOJI_MART.md',
    'Swap it out, prop by prop',
  ],
  [
    'Upgrading from v4',
    'docs/v5/MIGRATION.md',
    'What changed and what to check',
  ],
  [
    'Prompts for AI assistants',
    'docs/v5/PROMPTS.md',
    'Paste into your coding agent',
  ],
];

export function InstallSection() {
  const [path, setPath] = useState(PATHS[0]);
  return (
    <section id="install" className={styles.section}>
      <div className={styles.sectionContent}>
        <h2 className={styles.sectionTitle}>Install</h2>
        <div className={styles.paths} role="group" aria-label="Ways to use it">
          {PATHS.map((each) => (
            <button
              key={each.name}
              type="button"
              aria-pressed={path === each}
              onClick={() => setPath(each)}
            >
              {each.name}
            </button>
          ))}
        </div>
        <p className={styles.sectionText}>{path.text}</p>
        <div className={styles.command}>
          <code>{path.install}</code>
          <CopyButton
            text={path.install}
            label="install command"
            className={styles.commandCopy}
          />
        </div>
        <div className={styles.example}>
          <CopyButton
            text={path.code}
            label="example"
            className={styles.exampleCopy}
          />
          <pre tabIndex={0} aria-label={`${path.name} example`}>
            <code>{path.code}</code>
          </pre>
        </div>
        {path.more?.map(([item, text]) => {
          const command = `npx shadcn@latest add https://ealush.com/emoji-picker-react/r/${item}.json`;
          return (
            <React.Fragment key={item}>
              <p className={styles.sectionText}>{text}</p>
              <div className={styles.command}>
                <code>{command}</code>
                <CopyButton
                  text={command}
                  label={`${item} install command`}
                  className={styles.commandCopy}
                />
              </div>
            </React.Fragment>
          );
        })}
        <h3 className={styles.docsTitle}>Read the docs</h3>
        <ul className={styles.docs}>
          {DOCS.map(([title, file, text]) => (
            <li key={file}>
              <a href={`${REPO}/blob/master/${file}`}>{title}</a>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
