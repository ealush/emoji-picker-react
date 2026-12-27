# Props Reference

Complete list of all props accepted by `EmojiPicker`. All props are optional.

## General Configuration

| Prop              | Type         | Default            | Description                                                                                  |
| ----------------- | ------------ | ------------------ | -------------------------------------------------------------------------------------------- |
| `open`            | `boolean`    | `true`             | Controls the visibility of the picker. While closed it renders nothing but keeps its search, skin tone and reactions-mode state. |
| `colorScheme`     | `Theme`      | `Theme.LIGHT`      | The color scheme. Options: `'light'`, `'dark'`, `'auto'`. Preferred over `theme`, which CSS-in-JS wrappers (Emotion, styled-components, MUI) reserve. |
| `theme`           | `Theme`      | `Theme.LIGHT`      | Alias of `colorScheme`, kept for v4 compatibility.                                           |
| `emojiStyle`      | `EmojiStyle` | `EmojiStyle.NATIVE` | The emoji set to use. Options: `'apple'`, `'google'`, `'facebook'`, `'twitter'`, `'native'`. |
| `emojiVersion`    | `string`     | `null`             | Limit emojis to a specific Unicode emoji version (e.g., `"14.0"`). Native mode additionally filters detected unsupported glyphs, even with this cap set; see [native detection limits](docs/v5/API.md#5c-native-emoji-support-detection). |
| `lazyLoadEmojis`  | `boolean`    | `false`            | If true, emoji images are loaded only when they scroll into view.                            |
| `autoFocusSearch` | `boolean`    | `true`             | Focuses the search input automatically when the picker mounts.                               |
| `keepSearchFocus` | `boolean`    | `false`            | Keeps focus in the search input while the arrow keys move a highlight through the emojis, so typing can continue. Enter selects the highlighted emoji. By default the arrow keys move focus into the grid. See [API.md](docs/v5/API.md#4a-keep-focus-in-search). |
| `searchOrder`     | `'relevance' \| 'configured'` | `'relevance'` | Order of the search results: best match first, or your own order (`suggestedEmojis`, then the categories). See [API.md](docs/v5/API.md#result-order). |
| `emojiData`       | `object \| () => Promise` | `undefined` | Locale dataset, or a loader such as `() => import('emoji-picker-react/data/emojis-fr')` to code-split it. With `emoji-picker-react/cdn`, pass it to skip the jsDelivr request that entry makes by default. See [INTERNATIONALIZATION.md](INTERNATIONALIZATION.md). |
| `labels`          | `Partial<PickerLabels>` | `undefined` | Localizes every user-facing string (search, results announcements, tabs, reactions, skin tones, loading errors and retry). Overrides the translations a locale `emojiData` carries. |

## Dimensions & Styling

| Prop        | Type                 | Default | Description                                           |
| ----------- | -------------------- | ------- | ----------------------------------------------------- |
| `width`     | `string \| number`   | `350`   | Picker width. Numbers are treated as pixels.          |
| `height`    | `string \| number`   | `450`   | Picker height. Numbers are treated as pixels. `"auto"` fits the content, so a short search shrinks the picker; it grows back up to 450px, or to your own `max-height` (`style.maxHeight`, or an unlayered class; a class inside an `@layer`, as in Tailwind v4, needs the setup described in API.md). See [API.md](docs/v5/API.md#11b-height-that-fits-the-results). |
| `columns`   | `number`             | `undefined` | Emojis per row. The width then fits the columns unless you set `width`; a narrower container shows fewer columns. |
| `style`     | `CSSProperties`      | `{}`    | Inline styles applied to the root element.            |
| `className` | `string`             | `""`    | CSS class applied to the root element.                |
| `unstyled`  | `boolean`            | `false` | Remove the built-in look from every part (colors, borders, rounding, button resets, typography); keep layout, geometry and behavior. Style the parts with `[data-epr-part]` selectors and your own CSS, Tailwind, CSS Modules or CSS-in-JS. Color variables have no effect in this mode; size variables still apply. |
| `cssLayer`  | `string`             | `undefined` | Emit the picker's CSS inside this cascade layer (e.g. `"epr"`). Use with Tailwind v4 or other `@layer` setups and order it after your reset, before your utilities: `@layer theme, base, epr, components, utilities;`. |
| `components` | `PickerComponents` | `undefined` | Your own components for `Emoji`, `CategoryHeader`, `CategoryButton`, `SkinToneButton`, `ClearButton` and `ExpandButton`. Each receives managed props plus metadata (`emoji`, `category` or `tone`); remove the metadata and spread the rest onto one native element. The picker keeps behavior, accessibility and geometry. See [PRIMITIVES.md](docs/v5/PRIMITIVES.md#parts-and-replacements). |

Theme the built-in look via [CSS variables](CSS_VARIABLES.md). With `unstyled`, style the parts directly; see [the README](README.md#unstyled-your-design-the-supplied-layout).

## Events & Interaction

| Prop                    | Type                                                     | Description                                                                        |
| ----------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `onEmojiClick`          | `(emojiData: EmojiClickData, event: MouseEvent, api: OnEmojiClickApi) => void` | Called when the user selects an emoji (click, or Enter/Space on a focused emoji). `api.collapseToReactions()` returns to the reactions bar. |
| `onReactionClick`       | `(emojiData: EmojiClickData, event: MouseEvent, api: OnEmojiClickApi) => void` | Called when the user selects a reaction in reactions mode.                          |
| `onSkinToneChange`      | `(skinTone: SkinTones) => void`                          | Callback triggered when the user selects a new skin tone.                          |
| `onSearchChange`        | `(value: string) => void`                                | Emitted synchronously with each user search edit (committed, or proposed when `searchValue` is controlled). |
| `onReactionsModeChange` | `(reactionsOpen: boolean) => void`                       | Callback triggered when the picker transitions between reactions mode and the full picker. |

### Controlled search

Set an accepted `searchValue` synchronously in `onSearchChange`, as for any controlled React input. You may also reject a proposal or set a different value. For slow work, keep the text in state at once and delay the work:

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

## Search & Categories

| Prop                     | Type                     | Default                   | Description                                                          |
| ------------------------ | ------------------------ | ------------------------- | -------------------------------------------------------------------- |
| `searchDisabled`         | `boolean`                | `false`                   | If true, the search bar is completely removed.                       |
| `searchPlaceholder`      | `string`                 | `"Search"`                | Placeholder text for the search input.                               |
| `searchLabel`            | `string`                 | _(English default)_       | Accessible label for the search input.                               |
| `searchClearButtonLabel` | `string`                 | `"Clear"`                 | Aria label for the search clear button.                              |
| `searchValue`            | `string`                 | `undefined`               | Controlled search value (raw text). User edits emit `onSearchChange` proposals; the parent decides what is accepted. |
| `defaultSearchValue`     | `string`                 | `undefined`               | Uncontrolled initial search value, read once per mounted lifetime.   |
| `categories`             | `(Categories \| CategoryConfig)[]` | _(All)_         | Categories to show, in order: `Categories` values or `{ category, name, icon?, group? }` objects. |
| `suggestedEmojisMode`    | `SuggestionMode`         | `SuggestionMode.FREQUENT` | Logic for "Suggested" category. Options: `'recent'`, `'frequent'`.   |
| `suggestedEmojis`        | `string[]`               | `undefined`               | Caller-defined Suggested category contents/order: unified IDs, custom emoji IDs or emoji characters. While present, `suggestedEmojisMode` is ignored for contents and picks are not recorded in the browser's recents (`localStorage`); record them from `onEmojiClick`. |
| `defaultSkinTone`        | `SkinTonesValue`         | `'neutral'`               | The initial skin tone: `SkinTones` enum or its value (`'neutral'`, `'1f3fb'`, `'1f3fc'`, `'1f3fd'`, `'1f3fe'`, `'1f3ff'`). |
| `skinTone`               | `SkinTonesValue`         | `undefined`               | Controlled skin tone (pair with `onSkinToneChange`).                 |
| `skinTonesDisabled`      | `boolean`                | `false`                   | If true, users cannot change the skin tone.                          |
| `variationsDisabled`     | `boolean`                | `false`                   | Turns off skin-tone variations in the grid: no long press, no variation marker, and Space selects the emoji instead of opening a menu. The active skin tone still applies. Also a `Root` prop. |
| `skinTonePickerLocation` | `SkinTonePickerLocation` | `SEARCH`                  | Location of the skin tone trigger. Options: `'SEARCH'`, `'PREVIEW'`, `'NONE'`. When the chosen region is absent (`searchDisabled`, or `previewConfig.showPreview: false`) the control moves to the other region, or is off when neither exists. |

## Customization & Advanced

| Prop            | Type                                             | Default                 | Description                                                              |
| --------------- | ------------------------------------------------ | ----------------------- | ------------------------------------------------------------------------ |
| `customEmojis`  | `CustomEmoji[]`                                  | `[]`                    | Array of custom image-based emojis to inject. See [CUSTOMIZATION.md](CUSTOMIZATION.md). |
| `hiddenEmojis`  | `string[]`                                       | `[]`                    | Array of unified IDs (e.g., `'1f921'`) or custom emoji ids to hide from the picker. Case-insensitive. |
| `previewConfig` | `PreviewConfig`                                  | `{ showPreview: true }` | Configuration for the bottom preview bar. See [CUSTOMIZATION.md](CUSTOMIZATION.md). |
| `getEmojiUrl`   | `(unified: string, style: EmojiStyle) => string` | -                       | Function to override the default CDN URL for emoji images.               |
| `categoryIcons` | `CategoryIcons`                                  | `{}`                    | Map `Categories` enum values to custom React nodes for navigation icons. See [CUSTOMIZATION.md](CUSTOMIZATION.md). |
| `nonce`         | `string`                                         | `undefined`             | Content Security Policy (CSP) nonce for the inline style tag. See [CUSTOMIZATION.md](CUSTOMIZATION.md). |

## Reactions Picker Mode

| Prop                   | Type       | Default         | Description                                                              |
| ---------------------- | ---------- | --------------- | ------------------------------------------------------------------------ |
| `reactionsDefaultOpen` | `boolean`  | `false`         | If true, mounts in "Reactions" mode (single row) instead of full picker. |
| `reactions`            | `string[]` | _(Default Set)_ | Emojis for the reactions bar: unified IDs (`'1f44d'`) or the characters themselves (`'👍'`). |
| `allowExpandReactions` | `boolean`  | `true`          | If true, shows a `+` button to switch from reactions to full picker.     |

### Default picker root attributes

`EmojiPicker` accepts `id`, `title`, `lang`, `dir`, `aria-*` and `data-*` identifying
attributes on its root, alongside `className` and `style`. Its public types include
the named attributes and React ARIA attributes. The library reserves `role` and
`data-epr-*`; use a wrapper or primitives for other native event handlers.
