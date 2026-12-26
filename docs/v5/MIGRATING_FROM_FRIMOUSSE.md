# Migrating from Frimousse

[Frimousse](https://github.com/liveblocks/frimousse) and `emoji-picker-react/primitives` are both composable, unstyled pickers, so the move is mostly part by part. The `before` and `after` components below are compiled, built and driven in a browser by [`tools/migrate/verify`](../../tools/migrate/verify/run.ts), against frimousse 0.4.0 and emoji-picker-react 5.6.1.

## Should you migrate?

Stay on Frimousse if the smallest bundle matters most, or if you want Emojibase's newest emojis without shipping a release. Its initial JavaScript is 9.0 KB gzipped against 36.7 KB for our primitives, which also load a 32.1 KB data chunk after first render (`npm run compare:sizes`, 2026-12-25). It also lets you replace the row element, and it can turn sticky headers off.

Move if you need one of these:

- **No third-party request.** Frimousse downloads its data from jsDelivr unless you host Emojibase yourself and set `emojibaseUrl`. Ours ships in your own bundle.
- **A visible failure.** With jsDelivr unreachable on a first visit, Frimousse stays on its loading state. We have `LoadError` with a retry.
- **More built in.** Category tabs, recently used emojis, custom image emojis, long-press skin tones, localized control labels, reactions, and a ready-made `<EmojiPicker />`.
- **React 16.8 or 17.** Frimousse requires React 18 or 19.

## Install

```bash
npm uninstall frimousse
npm install emoji-picker-react
```

## Let your CSS win

Do this first. Without it the picker's own styles can beat yours on custom cells and headers: a `size-7` cell renders at 40px, not 28. Frimousse ships no styles, so you never needed it.

Pass `cssLayer="epr"`, as every `after` example here does. With **plain CSS or CSS Modules** that is all, because unlayered rules beat layered ones. It also means an unlayered reset such as `button { padding: … }` now beats the picker's layout. With **Tailwind v4**, also declare the layer order before the import:

```css
@layer theme, base, epr, components, utilities;
@import 'tailwindcss';
```

A [shadcn/ui port](../../tools/migrate/fixtures/frimousse/after/ShadcnPicker.tsx) of [Frimousse's registry component](../../tools/migrate/fixtures/frimousse/before/ShadcnPicker.tsx), and a [custom-row picker with a skin tone menu](../../tools/migrate/fixtures/frimousse/after/CustomPicker.tsx), are tested alongside the examples below.

## Basic picker

Before:

```tsx
import { EmojiPicker } from 'frimousse';
import * as React from 'react';

export function BasicPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <EmojiPicker.Root
      className="basic-picker"
      onEmojiSelect={({ emoji }) => onPick(emoji)}
    >
      <EmojiPicker.Search />
      <EmojiPicker.Viewport>
        <EmojiPicker.Loading>Loading…</EmojiPicker.Loading>
        <EmojiPicker.Empty>No emoji found.</EmojiPicker.Empty>
        <EmojiPicker.List />
      </EmojiPicker.Viewport>
    </EmojiPicker.Root>
  );
}
```

After:

```tsx check
import {
  Empty,
  List,
  LoadError,
  Loading,
  Root,
  Search,
  Viewport,
} from 'emoji-picker-react/primitives';
import * as React from 'react';

export function BasicPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <Root
      className="basic-picker"
      columns={9}
      cssLayer="epr"
      keepSearchFocus
      onEmojiClick={({ emoji }) => onPick(emoji)}
    >
      <Search />
      <Viewport>
        <Loading>Loading…</Loading>
        <LoadError />
        <Empty>No emoji found.</Empty>
        <List />
      </Viewport>
    </Root>
  );
}
```

`keepSearchFocus` keeps focus in the search field on the arrow keys, as Frimousse does; without it they move focus into the grid. With it, style `[data-epr-highlighted]` or the highlight is invisible.

Both need a height: give the root one and let the viewport fill it. Without it we render every emoji at once and warn in development.

```css
.basic-picker {
  display: flex;
  flex-direction: column;
  width: fit-content;
  height: 360px;
}
.basic-picker [data-epr-part='viewport'] {
  flex: 1;
}
.basic-picker [data-epr-part='emoji']:hover,
.basic-picker [data-epr-highlighted] {
  background: #e4e4e7;
}
```

## Fully styled grid

Before:

```tsx
import { EmojiPicker, type EmojiPickerListComponents } from 'frimousse';
import * as React from 'react';

const components: Partial<EmojiPickerListComponents> = {
  CategoryHeader: ({ category, ...props }) => (
    <div {...props} className="grid-header">
      {category.label}
    </div>
  ),
  Row: ({ children, ...props }) => (
    <div {...props} className="grid-row">
      {children}
    </div>
  ),
  Emoji: ({ emoji, ...props }) => (
    <button {...props} className="grid-cell">
      {emoji.emoji}
    </button>
  ),
};

export function GridPicker({ onPick }: { onPick: (label: string) => void }) {
  return (
    <EmojiPicker.Root
      className="grid-picker"
      columns={8}
      onEmojiSelect={({ label }) => onPick(label)}
    >
      <EmojiPicker.Search className="grid-search" />
      <EmojiPicker.Viewport className="grid-viewport">
        <EmojiPicker.List components={components} />
      </EmojiPicker.Viewport>
      <EmojiPicker.ActiveEmoji>
        {({ emoji }) => (
          <output className="grid-preview">
            {emoji ? `${emoji.emoji} ${emoji.label}` : 'Pick one'}
          </output>
        )}
      </EmojiPicker.ActiveEmoji>
    </EmojiPicker.Root>
  );
}
```

After:

```tsx check
import {
  type CategoryHeaderRenderProps,
  type EmojiClickData,
  type EmojiRenderProps,
  List,
  Root,
  Search,
  useActiveEmoji,
  Viewport,
} from 'emoji-picker-react/primitives';
import * as React from 'react';

// Frimousse's `label` is the last of `names`.
const label = (names: string[]) => names[names.length - 1];

function Header({ category, ...props }: CategoryHeaderRenderProps) {
  return (
    <div {...props} className={`${props.className} grid-header`}>
      {category.name}
    </div>
  );
}

function Cell({ emoji, ...props }: EmojiRenderProps) {
  return (
    <button {...props} className={`${props.className} grid-cell`}>
      {emoji.emoji}
    </button>
  );
}

const components = { CategoryHeader: Header, Emoji: Cell };

function ActivePreview() {
  const emoji: EmojiClickData | null = useActiveEmoji();
  return (
    <output className="grid-preview">
      {emoji ? `${emoji.emoji} ${label(emoji.names)}` : 'Pick one'}
    </output>
  );
}

export function GridPicker({ onPick }: { onPick: (label: string) => void }) {
  return (
    <Root
      className="grid-picker"
      columns={8}
      cssLayer="epr"
      keepSearchFocus
      onEmojiClick={({ names }) => onPick(label(names))}
    >
      <Search className="grid-search" />
      <Viewport className="grid-viewport">
        <List components={components} />
      </Viewport>
      <ActivePreview />
    </Root>
  );
}
```

The styles for this example:

```css
.grid-picker {
  --epr-emoji-size: 24px;
  --epr-emoji-padding: 6px;
  display: flex;
  flex-direction: column;
  width: fit-content;
  height: 360px;
  background: rgb(24, 24, 27);
  color: rgb(250, 250, 250);
}
.grid-viewport {
  flex: 1;
}
.grid-picker [data-epr-part='search-input'] {
  background: rgb(39, 39, 42);
  color: inherit;
  border: 0;
  border-radius: 6px;
  padding: 8px;
}
.grid-picker .grid-header {
  background: rgb(24, 24, 27);
  color: rgb(161, 161, 170);
  font-size: 12px;
  padding: 6px;
}
.grid-picker .grid-cell {
  width: 36px;
  height: 36px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  font-size: 22px;
}
.grid-picker [data-epr-part='emoji'].grid-cell:hover,
.grid-picker [data-epr-part='emoji'].grid-cell:focus-visible {
  background: rgb(63, 63, 70);
}
.grid-preview {
  padding: 8px;
}
.grid-picker [data-epr-part='emoji'].grid-cell[data-epr-highlighted] {
  background: rgb(63, 63, 70);
}
```

Spread every managed prop onto your element, and keep the `className` you receive: append yours to it.

**Cell size** is `--epr-emoji-size` + 2 × `--epr-emoji-padding`; the defaults are 30px and 5px, so 40px. For a 28px cell set 20px and 4px. The grid places cells by these variables on the root, so set them on the picker (`.grid-picker` above), not on your cell.

There is no `Row` component: the grid owns row layout. Put a row's side inset on the list's container instead, for example `[data-epr-part='viewport'] { padding-inline: 4px }`.

The preview above is hand-built to match the original. `<Preview />` is the built-in alternative.

## Controlled editor interaction

Insert at the caret, controlled search and skin tone, French, and Escape returning focus to the field.

Before:

```tsx
import { EmojiPicker, type SkinTone } from 'frimousse';
import * as React from 'react';

export function EditorPicker() {
  const input = React.useRef<HTMLTextAreaElement>(null);
  const [text, setText] = React.useState('ship it');
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [skinTone, setSkinTone] = React.useState<SkinTone>('none');

  const insert = (value: string) => {
    const field = input.current!;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    setText(text.slice(0, start) + value + text.slice(end));
    setOpen(false);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + value.length, start + value.length);
    });
  };

  return (
    <div>
      <textarea
        aria-label="Message"
        ref={input}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="button" onClick={() => setOpen(!open)}>
        Add emoji
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Emoji"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setOpen(false);
              input.current!.focus();
            }
          }}
        >
          <EmojiPicker.Root
            className="editor-picker"
            locale="fr"
            skinTone={skinTone}
            onEmojiSelect={({ emoji }) => insert(emoji)}
          >
            <EmojiPicker.Search
              autoFocus
              aria-label="Chercher"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <EmojiPicker.SkinTone>
              {({ skinTone: current }) => (
                <button
                  type="button"
                  onClick={() =>
                    setSkinTone(current === 'none' ? 'medium' : 'none')
                  }
                >
                  Teinte
                </button>
              )}
            </EmojiPicker.SkinTone>
            <EmojiPicker.Viewport>
              <EmojiPicker.Loading>Chargement…</EmojiPicker.Loading>
              <EmojiPicker.Empty>Aucun emoji.</EmojiPicker.Empty>
              <EmojiPicker.List />
            </EmojiPicker.Viewport>
          </EmojiPicker.Root>
        </div>
      ) : null}
    </div>
  );
}
```

After:

```tsx check
import {
  Empty,
  List,
  LoadError,
  Loading,
  Root,
  Search,
  SkinTone,
  SkinTones,
  type SkinTonesValue,
  Viewport,
} from 'emoji-picker-react/primitives';
import * as React from 'react';

// At module scope: a new loader identity means a new dataset.
const french = () => import('emoji-picker-react/data/emojis-fr');

export function EditorPicker() {
  const input = React.useRef<HTMLTextAreaElement>(null);
  const [text, setText] = React.useState('ship it');
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [skinTone, setSkinTone] = React.useState<SkinTonesValue>(
    SkinTones.NEUTRAL,
  );

  const insert = (value: string) => {
    const field = input.current!;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    setText(text.slice(0, start) + value + text.slice(end));
    setOpen(false);
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + value.length, start + value.length);
    });
  };

  return (
    <div>
      <textarea
        aria-label="Message"
        ref={input}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <button type="button" onClick={() => setOpen(!open)}>
        Add emoji
      </button>
      {open ? (
        <div
          role="dialog"
          aria-label="Emoji"
          onKeyDown={(event) => {
            // The picker takes Escape to drop a highlight or clear a search.
            if (event.key === 'Escape' && !event.defaultPrevented) {
              setOpen(false);
              input.current!.focus();
            }
          }}
        >
          <Root
            className="editor-picker"
            columns={9}
            cssLayer="epr"
            emojiData={french}
            labels={{ searchLabel: 'Chercher', searchPlaceholder: 'Chercher' }}
            autoFocusSearch
            keepSearchFocus
            searchValue={search}
            onSearchChange={setSearch}
            skinTone={skinTone}
            onSkinToneChange={setSkinTone}
            onEmojiClick={({ emoji }) => insert(emoji)}
          >
            <Search>
              <SkinTone />
            </Search>
            <Viewport>
              <Loading>Chargement…</Loading>
              <LoadError />
              <Empty>Aucun emoji.</Empty>
              <List />
            </Viewport>
          </Root>
        </div>
      ) : null}
    </div>
  );
}
```

The styles for this example:

```css
.editor-picker {
  display: flex;
  flex-direction: column;
  width: fit-content;
  height: 320px;
  border: 1px solid #ccc;
}
.editor-picker [data-epr-part='viewport'] {
  flex: 1;
}
[data-epr-highlighted] {
  outline: 2px solid rgb(37, 99, 235);
}
```

Three things changed that the types do not tell you:

- **Escape.** Each press does one thing: it closes an open skin tone menu, drops the keyboard highlight if the arrow keys set one, then clears a non-empty search, then reaches your handler. After typing and arrowing that is three presses. The picker calls `preventDefault` on every press it uses, so check `event.defaultPrevented`.
- **Arrow keys.** With `keepSearchFocus`, Left and Right still move the text caret until an emoji is highlighted; in Frimousse they always move the highlight.
- **Skin tone.** `onSkinToneChange` reports the built-in `SkinTone` control's choice, so controlled state needs no render prop.

Your app still owns the popover, its placement, outside-click dismissal, and caret bookkeeping, as before.

## Callbacks and state

| Frimousse                             | emoji-picker-react                                 | Notes                                                                                                                                                                         |
| ------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onEmojiSelect({ emoji, label })`     | `onEmojiClick(data, event)`                        | `data.emoji` is the character. The label is `data.names[data.names.length - 1]`, in lowercase (`rocket`, not `Rocket`). `data.unified` is the code.                           |
| `ActiveEmoji`, `useActiveEmoji()`     | `useActiveEmoji()`                                 | Returns the click payload or `null`, not `undefined`.                                                                                                                         |
| `SkinTone`, `useSkinTone()`           | `<SkinTone />`, `useSkinTone()`                    | The hook returns `[tone, setTone]`. There is no variations list: use `<SkinTone />`, or [keep your own table](../../tools/migrate/fixtures/frimousse/after/CustomPicker.tsx). |
| `SkinToneSelector`                    | `<SkinTone />`                                     | Opens a row of tones instead of cycling.                                                                                                                                      |
| `skinTone="medium"`                   | `skinTone={SkinTones.MEDIUM}`                      | See the table below. Use `defaultSkinTone` when you do not control it.                                                                                                        |
| `<Search value onChange>`             | `searchValue` and `onSearchChange` on `Root`       | `onSearchChange` receives the string.                                                                                                                                         |
| `<Search />` (only the input)         | `<SearchInput />`                                  | Use it inside your own wrapper. Our `<Search />` adds an icon and a clear button.                                                                                             |
| `Empty` with `({ search }) => …`      | `Empty` with `({ search }) => …`                   | Same shape.                                                                                                                                                                   |
| `Loading`                             | `Loading` and `LoadError`                          |                                                                                                                                                                               |
| `columns` (default 9)                 | `columns`                                          | No default: the grid fits the width. Pass `9` to match.                                                                                                                       |
| `sticky={false}`                      | none                                               | Category headers are always sticky.                                                                                                                                           |
| `components.Emoji`, `.CategoryHeader` | `List components` or `Root components`             | `category.label` becomes `category.name`.                                                                                                                                     |
| `components.Row`                      | none                                               |                                                                                                                                                                               |
| `getEmojiDetails`, `useEmojiDetails`  | `getEmojiByUnified` from `emoji-picker-react/data` | `getEmojiByUnified(data.unified)?.name` is the label. It takes a code, not a character, returns the base record, and bundles the English dataset.                             |

Skin tones: `'none'` → `NEUTRAL` (`'neutral'`), `'light'` → `LIGHT` (`'1f3fb'`), `'medium-light'` → `MEDIUM_LIGHT` (`'1f3fc'`), `'medium'` → `MEDIUM` (`'1f3fd'`), `'medium-dark'` → `MEDIUM_DARK` (`'1f3fe'`), `'dark'` → `DARK` (`'1f3ff'`). Convert stored preferences.

## Styling attributes

| Frimousse                                              | emoji-picker-react                                         |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| `[frimousse-root]`                                     | `[data-epr-part='root']`                                   |
| `[frimousse-search]`                                   | `[data-epr-part='search-input']` (`search` is its wrapper) |
| `[frimousse-viewport]`                                 | `[data-epr-part='viewport']`                               |
| `[frimousse-list]`                                     | `[data-epr-part='list']`                                   |
| `[frimousse-category-header]`                          | `[data-epr-part='category-label']`                         |
| `[frimousse-emoji]`                                    | `[data-epr-part='emoji']`                                  |
| `[frimousse-skin-tone-selector]`                       | `[data-epr-part='skin-tone']`                              |
| `[data-active]` on an emoji                            | `:hover`, `:focus-visible` and `[data-epr-highlighted]`    |
| `[data-focused]` on the root                           | `:focus-within`                                            |
| `--frimousse-emoji-font`                               | `--epr-emoji-font-family`                                  |
| `--frimousse-viewport-width`, `--frimousse-row-height` | none; size with `columns` and `--epr-emoji-size`           |

**What depends on `emoji.isActive`.** Frimousse passes `emoji.isActive` to a custom `Emoji` component. Ours does too, but in the ES module builds of 5.0.1, 5.0.2 and 5.1.1 to 5.4.0 it stays `false` once your app is bundled, and `[data-epr-active]` is never set on emoji cells. If your Frimousse cell reads `isActive` to change its content or classes, that part does not carry over on those versions: style `:hover`, `:focus-visible` and `[data-epr-highlighted]` (the keyboard highlight with `keepSearchFocus`) instead. The components in this guide use neither, and the hand-built preview (`useActiveEmoji()`) is not affected.

## Data, loading and caching

| Frimousse                                                                                | emoji-picker-react                                                         |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Fetches Emojibase from jsDelivr, caches it in `localStorage`, revalidates once a session | Loads a chunk from your own bundle; your HTTP cache handles it             |
| `emojibaseUrl`                                                                           | `emojiData={loader}` that fetches your copy                                |
| `resolveEmojiData(locale, { signal })`                                                   | `emojiData={({ signal }) => …}` returning [our dataset shape](DATA_API.md) |
| `createEmojiDataCache`                                                                   | none; cache inside your loader                                             |
| `locale="fr"`                                                                            | `emojiData={french}`, a loader declared at module scope (below)            |
| `emojiVersion={15}`                                                                      | `emojiVersion="15.0"`                                                      |
| Hides emojis the device cannot draw                                                      | The same in the default native style                                       |

Declare the loader once, outside your component. An inline function is a new loader on every render, so the dataset loads again:

```ts
const french = () => import('emoji-picker-react/data/emojis-fr');
```

The same 28 locale codes are available. A locale dataset translates emoji and category names; translate the controls with `labels`.

**Custom data is application work.** A Frimousse resolver's `{ emojis, categories, skinTones }` object is not accepted. To remove emojis, use `hiddenEmojis`; to add your own images, use `customEmojis`; to change names or keywords, edit a copy of one of our datasets in a loader.

**Categories** differ: Frimousse's "Smileys & emotion" and "People & body" are one "Smileys & People" section here.

**Recently used.** We add a "Frequently Used" section stored in `localStorage`, which Frimousse does not have. To leave it out, pass `categories` without `Categories.SUGGESTED`.

See also [Primitives](PRIMITIVES.md) and [Styling](STYLING.md).
