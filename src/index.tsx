// The batteries-included entry promises synchronous access to the English
// dataset. The primitives entry intentionally leaves this unregistered so
// compositions can load it on demand; the CDN entry fetches it.
import './data/registerDefaultEmojiData';

import * as React from 'react';

import { SearchFallbackContext } from './components/context/PickerDataContext';
import { getRegisteredDefaultEmojiData } from './data/defaultEmojiData';
import { withoutFe0f } from './data-core/prepare';
import {
  matchQuery,
  englishNamesIfBothMatch,
  queryWords,
} from './data-core/search';
import type { DataEmoji } from './dataUtils/DataTypes';
import type { FilterDict } from './hooks/useFilter';
import Picker, { PickerProps } from './picker';

export * from './picker';

// A picker with its own dataset also finds English words, when nothing else
// matches, and then words of the two languages together.
function searchEnglish(
  query: string,
  dict: FilterDict,
  byUnified: Record<string, DataEmoji>,
) {
  if (Object.keys(dict).length) return;
  const english = getRegisteredDefaultEmojiData()!;
  for (const { unified, names } of matchQuery(query, { emojiData: english })) {
    // A dataset may spell an ID without FE0F.
    const emoji = byUnified[unified] ?? byUnified[withoutFe0f(unified)];
    // The English names rank it; it is shown under its own.
    if (emoji) dict[emoji.u] = { ...emoji, n: names as string[] };
  }
  if (Object.keys(dict).length) return;
  const words = queryWords(query);
  for (const emoji of Object.values(byUnified)) {
    const also = englishNamesIfBothMatch(words, emoji.u, emoji.n, english);
    // Extra names for ranking only, on the search result's own copy.
    if (also) dict[emoji.u] = { ...emoji, also } as DataEmoji;
  }
}

export default function EmojiPicker(props: PickerProps) {
  return (
    <SearchFallbackContext.Provider value={searchEnglish}>
      <Picker {...props} />
    </SearchFallbackContext.Provider>
  );
}
