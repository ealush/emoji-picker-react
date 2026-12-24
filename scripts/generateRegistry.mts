import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

type Item = {
  name: string;
  title: string;
  description: string;
  files: string[];
  /** False until the item is deployed at its live URL. */
  published?: false;
  /**
   * Needs a library release that is not out. Not written to the site, since
   * shadcn installs any file it finds and ignores `meta.published`. Delete
   * this flag once the release is out and `dependencies` names it.
   */
  awaitsRelease?: true;
};

// The autocomplete rules and state are the composer demo's own files
// (demo/composer/src/autocomplete), copied unchanged.
const AUTOCOMPLETE = [
  'emoji-autocomplete.tsx',
  'useEmojiAutocomplete.ts',
  'findEmojiQuery.ts',
];

// Every item carries all the files it imports, so each installs on its own
// from a direct URL; no registry namespace is assumed.
const ITEMS: Item[] = [
  {
    name: 'emoji-picker',
    title: 'Emoji Picker React',
    description:
      'Composable emoji picker with keyboard navigation, localized labels, custom emoji and reactions.',
    files: ['emoji-picker.tsx'],
  },
  {
    name: 'emoji-reactions',
    title: 'Emoji reactions',
    description:
      'A compact reaction bar that expands into the full emoji picker.',
    files: ['emoji-reactions.tsx'],
    published: false,
  },
  {
    name: 'emoji-autocomplete',
    title: 'Emoji autocomplete',
    description:
      'A textarea that suggests emoji for :name, with keyboard selection and Escape to dismiss.',
    files: AUTOCOMPLETE,
    published: false,
    awaitsRelease: true,
  },
  {
    name: 'emoji-composer',
    title: 'Emoji composer',
    description:
      'A message box with :name suggestions and an emoji picker button.',
    files: ['emoji-composer.tsx', ...AUTOCOMPLETE, 'emoji-picker.tsx'],
    published: false,
    awaitsRelease: true,
  },
];

// REGISTRY_UNRELEASED=1 writes the held items too, to test their install.
const listed = ITEMS.filter(
  (item) => !item.awaitsRelease || process.env.REGISTRY_UNRELEASED === '1',
);

const items = listed.map(({ files, published, awaitsRelease, ...item }) => ({
  $schema: 'https://ui.shadcn.com/schema/registry-item.json',
  name: item.name,
  type: 'registry:ui',
  title: item.title,
  description: item.description,
  dependencies: ['emoji-picker-react@^5.0.0'],
  files: files.map((file) => ({
    path: `registry/${file}`,
    type: 'registry:ui',
    content: fs.readFileSync(path.join(root, 'registry', file), 'utf8'),
  })),
  ...(published === false ? { meta: { published } } : {}),
}));

// The registry index, served flat beside its items as the shadcn registry
// directory requires (`/r/registry.json` + `/r/{name}.json`). Index entries
// list files without `content`; the item JSON carries the source.
const index = {
  $schema: 'https://ui.shadcn.com/schema/registry.json',
  name: 'emoji-picker-react',
  homepage: 'https://ealush.com/emoji-picker-react',
  items: items.map((item) => ({
    ...item,
    $schema: undefined,
    files: item.files.map(({ path: file, type }) => ({ path: file, type })),
  })),
};

const out = path.join(root, 'website/public/r');
fs.mkdirSync(out, { recursive: true });
const write = (file: string, value: unknown) =>
  fs.writeFileSync(
    path.join(out, file),
    JSON.stringify(value, null, 2) + '\n',
  );
// A held item must not linger from an earlier run.
for (const { name } of ITEMS) {
  fs.rmSync(path.join(root, 'website/public/r', `${name}.json`), {
    force: true,
  });
}
for (const item of items) write(`${item.name}.json`, item);
write('registry.json', index);
console.log(
  `registry: generated ${items.map((item) => `${item.name}.json`).join(', ')} and registry.json in website/public/r`,
);
