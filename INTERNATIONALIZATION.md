# Internationalization (i18n)

Import the dictionary you need and pass it to the `emojiData` prop. The dataset translates emoji names, categories and the interface strings:

```tsx check
import * as React from 'react';
import EmojiPicker from 'emoji-picker-react';
import es from 'emoji-picker-react/data/emojis-es'; // Spanish

function App() {
  return <EmojiPicker emojiData={es} />;
}
```

## Follow the user's locale

`emoji-picker-react/locales` picks the dataset for a locale and loads it on demand. With no argument it reads the browser's languages (`navigator.languages`), in order, and falls back to English:

```tsx check
import * as React from 'react';
import EmojiPicker from 'emoji-picker-react';
import { emojiDataForLocale } from 'emoji-picker-react/locales';

export function App() {
  return <EmojiPicker emojiData={emojiDataForLocale()} />;
}
```

Pass your app's locale instead when you have one (a tag, or a list in preference order):

```tsx check
import * as React from 'react';
import EmojiPicker from 'emoji-picker-react';
import { emojiDataForLocale } from 'emoji-picker-react/locales';

export function App({ locale }: { locale: string }) {
  return <EmojiPicker emojiData={emojiDataForLocale(locale)} />;
}
```

Matching tries the exact tag (`es-MX`), then a few aliases (`zh-TW`, `zh-HK`, `zh-MO` and `zh-Hant-*` → `zh-hant`, other `zh-*` and every `zh-Hans-*` → `zh`, `no` and `nn` → `nb`, `es-419` and `es-US` → `es-mx`), then the language alone (`fr-CA` → `fr`). `matchEmojiDataLocale(locales)` returns the chosen id without loading anything, and `EMOJI_DATA_LOCALES` lists every id. With `/cdn`, the matcher picks the download: `cdnEmojiData(matchEmojiDataLocale())`.

Each dataset is its own chunk: of these, the application downloads only the one it picks. With the main entry, English is still part of the main bundle. `emojiDataForLocale` returns the same loader for the same dataset, so it is safe to call during render. Without a `window`, as in server rendering, the no-argument form chooses English, even where Node has a `navigator` of its own; the picker shows its loading state on both sides until the dataset arrives, so hydration still matches. The loading strings show before the dataset exists; translate them with `labels` (see below).

## Choose a dataset yourself

Search matches the names in the dataset in use, in every entry and in `searchEmojis`: with `emojiData={de}`, `Feuer` finds 🔥 and `fire` does not. To search English as well, add the English names to the dataset. Put them first, because the last name is the one shown, and build the dataset once, outside your components:

```tsx check
import type { EmojiData } from 'emoji-picker-react';
import de from 'emoji-picker-react/data/emojis-de';
import en from 'emoji-picker-react/data/emojis-en';

const english = new Map(
  Object.values(en.emojis)
    .flat()
    .map((emoji) => [emoji.u, emoji.n]),
);

export const germanAndEnglish = {
  ...de,
  emojis: Object.fromEntries(
    Object.entries(de.emojis).map(([group, list]) => [
      group,
      list.map((emoji) => ({
        ...emoji,
        n: [...(english.get(emoji.u) ?? []), ...emoji.n],
      })),
    ]),
  ),
} as EmojiData;
```

This bundles both datasets, and a query then matches names in either language at once.

To defer the additional locale to a separate chunk, pass a loader instead. The default entry still eagerly registers English; the picker shows its loading state until the selected locale resolves:

```tsx check
import * as React from 'react';
import EmojiPicker from 'emoji-picker-react';

const loadSpanish = () => import('emoji-picker-react/data/emojis-es');

export function App() {
  return <EmojiPicker emojiData={loadSpanish} />;
}
```

With `emoji-picker-react/cdn` nothing is bundled: pass a locale loader as above, or fetch the locale for the installed version from jsDelivr with `cdnEmojiData`:

```tsx check
import * as React from 'react';
import EmojiPicker, { cdnEmojiData } from 'emoji-picker-react/cdn';

export function SpanishFromCdn() {
  return <EmojiPicker emojiData={cdnEmojiData('es')} />;
}
```

To avoid eager English registration, use only the primitives entry for the picker and its runtime constants. Supply the locale loader explicitly; its dataset remains deferred. Importing the default entry elsewhere in the same application still registers English.

```tsx check
import * as React from 'react';
import {
  Root,
  Search,
  CategoryNav,
  Viewport,
  List,
  Empty,
  Loading,
  LoadError,
  Preview,
} from 'emoji-picker-react/primitives';

const loadSpanish = () => import('emoji-picker-react/data/emojis-es');

export function SpanishPicker() {
  return (
    <Root appearance="default" emojiData={loadSpanish} style={{ width: 350 }}>
      <Search />
      <CategoryNav />
      <Viewport style={{ height: 320 }}>
        <List />
        <Empty />
        <Loading />
        <LoadError />
      </Viewport>
      <Preview />
    </Root>
  );
}
```

## What a dataset translates

A locale dataset translates the whole picker by itself: emoji names (and so search), category names, the preview caption, and the interface strings in its `labels` field (search placeholder and label, clear button, results announcements, category navigation, reactions, and every skin tone). Skin-tone names come from CLDR. The other interface strings were not checked by native speakers, and corrections are welcome.

Three strings appear before the dataset arrives, or in place of it, so a dataset cannot provide them: `loading`, `loadingError` and `retryLoading`. When you pass a loader, translate them yourself. The search field is also visible while the dataset loads, in English until then; add `searchPlaceholder` and `searchLabel` to `labels` to avoid the change:

```tsx check
import * as React from 'react';
import EmojiPicker from 'emoji-picker-react';

const loadFrench = () => import('emoji-picker-react/data/emojis-fr');
const labels = {
  loading: 'Chargement…',
  loadingError: 'Impossible de charger les emojis.',
  retryLoading: 'Réessayer',
};

export function FrenchPicker() {
  return <EmojiPicker emojiData={loadFrench} labels={labels} />;
}
```

The `labels` prop overrides any string the dataset translates. Precedence, from lowest to highest: English defaults, then the dataset's `labels`, then the legacy `searchPlaceholder` / `searchLabel` / `searchClearButtonLabel` props, then `labels`. The English datasets (`emojis-en`, `emojis-en-gb`) carry no `labels`. Datasets you build yourself may include a partial `labels` object; any key it leaves out stays English.

The legacy `emoji-picker-react/dist/data/emojis-*` paths still resolve.

## Supported Languages

- `emojis-bn` (Bengali)
- `emojis-da` (Danish)
- `emojis-de` (German)
- `emojis-en-gb` (English, GB)
- `emojis-en` (English, US)
- `emojis-es-mx` (Spanish, Mexico)
- `emojis-es` (Spanish)
- `emojis-et` (Estonian)
- `emojis-fi` (Finnish)
- `emojis-fr` (French)
- `emojis-hi` (Hindi)
- `emojis-hu` (Hungarian)
- `emojis-it` (Italian)
- `emojis-ja` (Japanese)
- `emojis-ko` (Korean)
- `emojis-lt` (Lithuanian)
- `emojis-ms` (Malay)
- `emojis-nb` (Norwegian Bokmal)
- `emojis-nl` (Dutch)
- `emojis-pl` (Polish)
- `emojis-pt` (Portuguese)
- `emojis-ru` (Russian)
- `emojis-sv` (Swedish)
- `emojis-th` (Thai)
- `emojis-uk` (Ukrainian)
- `emojis-vi` (Vietnamese)
- `emojis-zh-hant` (Traditional Chinese)
- `emojis-zh` (Simplified Chinese)
