import {
  useClearedSearch,
  useFilterRef,
  useSearchTermState,
} from '../components/context/PickerContext';
import { useGetEmojisByCategory } from '../components/context/PickerDataContext';
import {
  categoryFromCategoryConfig,
  customGroupFromCategoryConfig,
} from '../config/categoryConfig';
import { useCategoriesConfig } from '../config/useConfig';
import { normalizeQuery } from '../data-core/prepare';
import {
  emojiCanonicalUnified,
  emojiUnified,
  unifiedWithoutSkinTone,
} from '../dataUtils/emojiUtils';
import { isCustomEmoji } from '../typeRefinements/typeRefinements';

import { useIsEmojiDisallowed } from './useDisallowedEmojis';
import { useIsEmojiFiltered } from './useFilter';
import { useIsEmojiHidden } from './useIsEmojiHidden';
import { useAcceptedSearchValue } from './useSearchController';

/**
 * Number of distinct emojis the list actually shows for the active search,
 * or null while no search is applied (or its results are not computed
 * yet). Uses the same predicates as the list itself, so configured
 * categories, emojiVersion, hiddenEmojis, platform support and failed
 * images are all accounted for — the raw match dictionary is not.
 */
export function useVisibleSearchResultCount(): number | null {
  const [searchTerm] = useSearchTermState();
  const filterRef = useFilterRef();
  const categories = useCategoriesConfig();
  const getEmojisByCategory = useGetEmojisByCategory();
  const isEmojiDisallowed = useIsEmojiDisallowed();
  const isEmojiHidden = useIsEmojiHidden();
  const isEmojiFiltered = useIsEmojiFiltered();

  if (!searchTerm || !filterRef.current[searchTerm]) {
    return null;
  }

  const visible = new Set<string>();
  for (const categoryConfig of categories) {
    const emojis = getEmojisByCategory(
      categoryFromCategoryConfig(categoryConfig),
      customGroupFromCategoryConfig(categoryConfig),
    );
    for (const emoji of emojis) {
      // The match check first: it rules out most of the dataset cheaply.
      if (
        !isEmojiFiltered(emojiCanonicalUnified(emoji)) &&
        !isEmojiDisallowed(emoji) &&
        !isEmojiHidden(emoji).hidden
      ) {
        visible.add(
          isCustomEmoji(emoji)
            ? emojiUnified(emoji)
            : unifiedWithoutSkinTone(emojiUnified(emoji)),
        );
      }
    }
  }
  return visible.size;
}

/**
 * The count to show with the search text. The text clears before the list
 * does: an empty search has no count, and a cleared search's count does not
 * come back under the next text.
 */
export function useShownResultCount(): number | null {
  const count = useVisibleSearchResultCount();
  const search = useAcceptedSearchValue();
  const { stale } = useClearedSearch();
  return !stale && normalizeQuery(search) ? count : null;
}
