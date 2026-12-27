# Integrating emoji-picker-react: agent guide

A decision-first guide for coding agents and the people reviewing their output. Every snippet here matches the shipped API.

For a task to paste into a coding agent, use the [setup, customization, recipe
adoption and v5 migration prompts](PROMPTS.md). Each is self-contained and
starts with installed-version discovery; the contracts below remain authoritative.

## 1. Check the installed version first

Everything below exists from `emoji-picker-react@5.0.0`, except: `keepSearchFocus` needs 5.1.0; the `emoji-picker-react/cdn` entry and `cdnEmojiData` need 5.3.0 (check `package.json` exports for `./cdn`); and `searchEmojis`' `order` option and its reading of shortcodes are in 5.5.0 and later; and `height="auto"` fits the results in 5.8.0 and later, which also make locale datasets translate the interface and add the `emoji-picker-react/locales` entry (check `package.json` exports for `./locales`). A 4.x installation has the same default `<EmojiPicker />` but none of the v5 additions.

1. Read the app's `package.json`, lockfile, and `node_modules/emoji-picker-react/package.json` (`version`, `exports`).
2. Read `node_modules/emoji-picker-react/llms-full.txt`: the full reference for that exact version, usable offline. `llms.txt` is a short index.
3. If the installed version is 4.x, use only v4 APIs (no `/primitives`, `unstyled`, `columns`, `components`, `labels` or loader `emojiData`), or upgrade: [MIGRATION.md](MIGRATION.md) lists every behavior change.

## 2. Pick a path

| The app needs | Use | The app styles | The picker owns |
| --- | --- | --- | --- |
| An emoji picker, fast | `<EmojiPicker />` | Nothing | Complete UI and behavior |
| The built-in look in brand colors | `<EmojiPicker />` + `colorScheme` + `--epr-*` color variables | Variables | Complete UI and behavior |
| Its own design, supplied layout | `<EmojiPicker unstyled />` | Every part, via `[data-epr-part]` | Layout, geometry, behavior |
| Its own layout or design-library components | `emoji-picker-react/primitives` | Layout and parts | State, grid, keyboard, ARIA, virtualization |
| Search or lookup without UI | `emoji-picker-react/data` | Everything | Dataset search and lookup |

BYOD means **bring your own design, design language and design library**. It works with plain CSS, CSS Modules, Tailwind, shadcn/ui, Emotion, styled-components and MUI.

**The styling rule.** Color variables (`--epr-bg-color`, `--epr-highlight-color`, …) theme the *built-in look*. `unstyled` and a bare `Root` remove the built-in look, so color variables do nothing there. Size variables (`--epr-emoji-size`, paddings, heights) work in every mode. To reuse the built-in look in a composition, pass `appearance="default"` to `Root`.

## 3. Batteries included

```tsx
import EmojiPicker from 'emoji-picker-react';

<EmojiPicker
  colorScheme="auto"
  columns={8}
  onEmojiClick={(data) => insertAtCaret(data.emoji)}
/>
```

`insertAtCaret` is your application's function. The host owns insertion, trigger state, placement and popover/dialog dismissal. Preserve the text selection and any suffix when inserting. For custom image emojis, `data.emoji` is the custom id; map it to your token or attachment. Search and selection never send messages.

## 4. BYOD with design-library components

```tsx
import * as React from 'react';
import * as Picker from 'emoji-picker-react/primitives';
import { Input, Button } from './design-system';

function Cell({ emoji, ...managed }: Picker.EmojiRenderProps) {
  return (
    <Button {...managed} variant={emoji.isActive ? 'highlighted' : 'quiet'} />
  );
}

const components = { Emoji: Cell };
const loadFrench = () => import('emoji-picker-react/data/emojis-fr');

function ComposerPicker({ onSelect }: {
  onSelect: (data: Picker.EmojiClickData) => void;
}) {
  return (
    <Picker.Root
      emojiData={loadFrench}
      onEmojiClick={onSelect}
      components={components}
      columns={8}
      className="composer-picker"
      style={{ height: 400 }}
      labels={{
        searchLabel: 'Rechercher un emoji',
        searchPlaceholder: 'Rechercher',
        loading: 'Chargement…',
        loadingError: 'Chargement impossible.',
        retryLoading: 'Réessayer',
      }}
    >
      <Picker.Panel className="composer-picker-panel">
        <Picker.SearchInput as={Input} />
        <Picker.Viewport>
          <Picker.List />
          <Picker.Empty />
          <Picker.Loading />
          <Picker.LoadError />
        </Picker.Viewport>
      </Picker.Panel>
    </Picker.Root>
  );
}
```

Adapt `Input` and `Button` props to the installed design library.

**Inputs.** `SearchInput as={Input}` infers `Input`'s own props, including required ones. `Input` must forward the supplied props and ref to a native `<input>`. Root owns the value: use `searchValue` / `onSearchChange` on Root, never `value`, `defaultValue` or a second controller on SearchInput. Libraries whose ref lands on a wrapper (MUI `TextField`) need an adapter: `inputRef` for the ref, `slotProps.htmlInput` for native props. See the copyable adapter in [ADOPTION.md](ADOPTION.md#inputs-with-a-wrapper-ref-including-mui).

**Controlled search.** Set an accepted value synchronously in `onSearchChange`, as for any controlled React input; rejecting a proposal or setting a different value is fine. Never await a request or a timer before setting it. Keep the text in state at once and delay the slow work:

```tsx
import * as React from 'react';
import EmojiPicker from 'emoji-picker-react';

export function Picker({ onQuery }: { onQuery: (query: string) => void }) {
  const [text, setText] = React.useState('');
  React.useEffect(() => {
    const timer = setTimeout(() => onQuery(text), 300);
    return () => clearTimeout(timer);
  }, [text, onQuery]);
  return <EmojiPicker searchValue={text} onSearchChange={setText} />;
}
```

**Cells, headers and controls.** `components` on Root or EmojiPicker replaces `Emoji`, `CategoryHeader`, `CategoryButton`, `SkinToneButton`, `ClearButton` and `ExpandButton`. Each receives managed props plus metadata: `emoji` (with `isActive`), `category` (with `isActive` on buttons) or `tone`. Remove the metadata and spread **all** remaining props, including `className` and the inline position `style`, onto one native element. Keep component identities stable (define them at module scope). Add a visible focus style. Design-library buttons often need `minWidth: 0` and compatible padding to fit the managed cell.

**Custom UI from hooks** (inside Root): `useActiveEmoji()` for previews, `useSkinTone()` for tone menus (respects controlled `skinTone`), `useSearchState()` (read-only) and `useSearchActions()` (`setValue`, `clear`) for search UI, `useCategoryNavigation()` (`categories`, `activeCategory`, `jumpToCategory`) for tabs, `usePickerMode()` (`reactionsOpen`, `expand`, `collapse`) for reactions, `useEmojiDataState()` (`loading`, `error`, `retry`) for loading UI.

## 5. Composition grammar

- One `Root` per picker. One `Viewport` containing one `List`. Wrappers, memo and HOCs around parts are fine.
- `Search` (input + icon + clear button) and `SearchInput` (only the input, or yours) are alternatives: use one.
- Optional parts: `CategoryNav` (`orientation="vertical"` for rails), `Preview`, `SkinTone`, `Empty`, `Loading`, `LoadError`. Search and Preview never insert SkinTone automatically; place it directly where needed.
- Root renders exactly the supplied children. For compact reactions, place `Reactions` outside `Panel` and put expanded parts inside `Panel`. Put layout props directly on Panel; there is no composition switch or panelProps prop.
- Conditionally mount Root to control its lifetime; unmounting aborts pending loading and discards picker state. The assembled EmojiPicker keeps its legacy `open` prop, which, as in v4, keeps search, skin tone and reactions mode while closed.
- Portaling a whole Root (into a popover) works; portaling individual parts out of Root does not.
- Order and place parts freely (search below the grid, a tab bar at the bottom or as a side rail, CSS reordering): arrow keys between parts follow their positions on screen. See [API.md](API.md#10-valid-composition).

## 6. Mistakes to avoid

| Don't | Do |
| --- | --- |
| `unstyled` + `--epr-bg-color` and expect a themed picker | Theme the default picker with variables, or style `[data-epr-part]` selectors under `unstyled` |
| Bare `Root colorScheme="dark"` and expect dark controls | `Root appearance="default" colorScheme="dark"` |
| `import { Categories } from 'emoji-picker-react'` in a primitives app | Import enums from `emoji-picker-react/primitives`; the main entry bundles the English dataset |
| Invent `asChild`, `onEmojiSelect`, `render` props, children inside `List`, or setters on `useSearchState` | Use `components`, `onEmojiClick`, and the action hooks above |
| `value` / `onChange` on `SearchInput` to control search | `searchValue` / `onSearchChange` on Root |
| Drop `style` or `className` from a custom cell | Spread every managed prop onto the native button |
| `stopPropagation` to block selection | `onEmojiClick` is the selection callback; filter there |
| Query cells with `getByRole('button')` in tests | `getByRole('gridcell', { name: 'grinning face' })` |
| A bare `Root` with no height | Give Root a height (`style={{ height: 400 }}` or a class), or `height: 'auto'` with a `maxHeight` to fit short results; otherwise every emoji renders at once and development builds warn |
| A new loader function on every render | Hoist the loader to module scope; a new identity means a new dataset |
| Hide the default focus ring on custom controls without a replacement | Provide `:focus-visible` styles |

## 6a. Types

Import types from the entry you use: `EmojiClickData`, `EmojiClickHandler`, `PickerLabels`, `CustomEmoji`, `PreviewConfig`, `PickerComponents`, `EmojiRenderProps`, `EmojiDataLoader` and the literal unions (`ThemeValue`, `EmojiStyleValue`, `SkinTonesValue`, `SuggestionModeValue`) come from both `emoji-picker-react` and `emoji-picker-react/primitives`; `RootProps` and the part prop types from `/primitives`; `EmojiInfo` from `/data`. The export index in `llms.txt` is generated from the entry sources and is complete.

## 7. Data, loading and bundle size

Hoist an emoji loader at module scope or memoize it. Loaders receive `{ signal }`; pass it to `fetch`. Rejection and malformed payloads show `LoadError` and set `useEmojiDataState().error`; `retry()` starts another attempt. Source changes, closing and unmount abort old attempts.

The main entry and `/data` register the English dataset synchronously. `emoji-picker-react/cdn` is the same picker with 40% less JavaScript (about 38 kB against 65 kB min+brotli) because it does not bundle the dataset: without `emojiData` it fetches the installed version's English dataset (about 32 kB as jsDelivr sends it, brotli) from jsDelivr (`cdnEmojiData('fr')` for other locales; pass an object or `() => import('emoji-picker-react/data/emojis-en')` to avoid the CDN). Recommend it (5.3.0 or later) when the app bundle itself must be small and a jsDelivr request is acceptable; recommend the main entry otherwise (a first visit downloads somewhat more in total, 70.8 kB against 65.4 kB), and always for offline apps or CSPs without `connect-src https://cdn.jsdelivr.net`. Mixing entries in one app is safe: each keeps its own default. A composed app that wants the dataset deferred must import runtime values only from `/primitives`. A static locale import is synchronous and SSR-safe; a dynamic loader defers the dataset. The initial JavaScript budget excludes deferred dataset traffic and React.

## 8. Styling details

Per-library snippets (plain CSS, CSS Modules, Tailwind, shadcn/ui, Emotion, styled-components, MUI) for the theme, unstyled and composed paths: [STYLING_RECIPES.md](STYLING_RECIPES.md).

- Target parts with `[data-epr-part]`: `root`, `panel`, `search`, `search-input`, `search-clear`, `skin-tone`, `skin-tone-button`, `category-nav`, `category-tab`, `viewport`, `list`, `category`, `category-label`, `category-content`, `emoji`, `variation-picker`, `preview`, `empty`, `loading`, `load-error`, `reactions`, `reaction`, `expand-reactions`. State: `[data-epr-active]` (hovered or focused emoji, active tab or tone), `[data-epr-highlighted]` (keyboard highlight with `keepSearchFocus`), `aria-selected`, `aria-pressed`.
- Variables yield to any consumer selector (zero specificity). For Tailwind v4, declare `@layer theme, base, epr, components, utilities;` and pass `cssLayer="epr"`.
- Under `unstyled` or a bare Root, give `[data-epr-part='variation-picker']` and sticky `category-label`s a background; they are transparent overlays otherwise.
- Do not override Viewport overflow, cell dimensions, category positioning or the inline cell positions. Change size variables or `columns` instead.
- Root dimensions come from `style`/`className`; EmojiPicker also takes `width` and `height`; `height="auto"` fits the results, capped at 450px unless you set `style.maxHeight` or a class limit (inside an `@layer`, see [API.md](./API.md#11b-height-that-fits-the-results)). With `columns`, the width fits the columns unless set.
- Use `colorScheme`, not `theme`, on components wrapped by Emotion, styled-components or MUI `styled()`.
- `dir="rtl"` mirrors the grid, tabs and tone fan; arrow keys follow the visual direction. Custom cells receive their position as `top` and `insetInlineStart`; spread `style` rather than reading `left`.
- `prefers-reduced-motion: reduce` turns off the library's own transitions.

## 9. Localization and accessibility

Locale datasets translate emoji names, category names, the preview caption and the interface strings. To follow the user's language, pass `emojiData={emojiDataForLocale(locale)}` from `emoji-picker-react/locales` (no argument: the browser's languages, English fallback); it returns a stable loader, so calling it during render is fine. Only `loading`, `loadingError` and `retryLoading` need `labels` when the dataset comes from a loader. Until it arrives, the search field shows its English texts too, unless `labels` gives them. `labels` overrides any translated string, and `previewConfig.defaultCaption` overrides the caption. Complete localization covers every visible and announced string in your composition: see [INTERNATIONALIZATION.md](../../INTERNATIONALIZATION.md).

Keep the managed ARIA props. Test keyboard selection, search and IME input, focus restoration and nested Escape inside the real host popover or dialog: Escape closes an open variation or tone menu before reaching the host, and clears a non-empty search; with nothing to undo it reaches the host untouched. Custom emojis with duplicate names share an accessible name; scope test queries to a category.

A host popover or dialog that should close on Escape must skip events the picker already used (5.1.1 and later): `if (event.key === 'Escape' && !event.defaultPrevented) close();`. Each press does one thing: it drops the keyboard highlight if the arrow keys set one, then clears a non-empty search, then reaches your handler. Make that check in React `onKeyDown` or in a listener on an element or `document`, not in a `window` capture listener: the picker handles Escape in one, so yours, added before the picker mounted, would run first, with `defaultPrevented` still `false`.

**Autocomplete in your own input** (for example `:rock`): in 5.5.0 and later, pass `order: 'relevance'` to `searchEmojis`. Without it, and in earlier releases, `searchEmojis` returns matches in dataset order, so slicing the first 8 can leave out the obvious one: rank before you slice (exact `name` first, then names that start with the query), or use a picker (5.2.0 or later), which ranks. The dataset stores no shortcodes: in 5.5.0 and later a query that finds nothing is read as one, so `thumbsup` finds 👍; earlier releases need `thumbs up`.

```ts
// Without the order option. `q` is what the user typed, such as `:rock`;
// releases before 5.5.0 do not strip the colon themselves.
const term = q.trim().replace(/^:|:$/g, '').toLowerCase();
const rank = (name: string) =>
  name === term ? 0 : name.startsWith(term) ? 1 : 2;
const suggestions = [...searchEmojis(term)]
  .sort((a, b) => rank(a.name) - rank(b.name))
  .slice(0, 8);
```

For autocomplete-style pickers where the user should keep typing while choosing, pass `keepSearchFocus`: the arrow keys move a highlight (`aria-activedescendant`, `[data-epr-highlighted]`) while focus stays in the search input, and Enter selects it. See [API.md](API.md#4a-keep-focus-in-search).

An "Add emoji" or other app action is the app's own button, composed next to the grid or inside `Viewport` after `List`; never a fake custom emoji, which search, recents and screen readers would treat as an emoji. See [API.md](API.md#10-valid-composition).
