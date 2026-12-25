import React from 'react';

import {
  useSuggestedEmojisConfig,
  useSuggestedEmojisModeConfig,
} from '../../config/useConfig';
import { getPickerDataSnapshot } from '../../data-core/pickerData';
import { normalizeQuery, withoutFe0f } from '../../data-core/prepare';
import { matchesTerms, matchRecords, queryWords } from '../../data-core/search';
import { splitTone, toneVariation } from '../../data-core/tones';
import {
  DataEmoji,
  DataEmojis,
  EmojiProperties as Keys,
} from '../../dataUtils/DataTypes';
import { emojiByUnified } from '../../dataUtils/emojiSelectors';
import {
  activeVariationFromUnified,
  emojiNames,
  unifiedWithoutSkinTone,
} from '../../dataUtils/emojiUtils';
import { getSuggested } from '../../dataUtils/suggested';
import { resolveSuggestedRenderIds } from '../../dataUtils/suggestedEmojis';
import { useDataIdentityStabilityWarning } from '../../hooks/useDataIdentityStabilityWarning';
import type { FilterDict } from '../../hooks/useFilter';
import { useIsMounted } from '../../hooks/useIsMounted';
import { Categories, EmojiData, SkinTones } from '../../types/exposedTypes';

import { usePickerConfig } from './PickerConfigContext';
import { useUpdateSuggested } from './PickerContext';

export interface PickerDataContextValue {
  emojiData: EmojiData;
  allEmojis: DataEmojis;
  allEmojisByUnified: Record<string, DataEmoji>;
  customGroups: Record<string, DataEmojis>;
  emojiByUnified: (unified?: string) => DataEmoji | undefined;
  activeVariationFromUnified: (unified: string) => SkinTones | null;
  /**
   * Query-to-filter-dict through the single shared prepared core: core
   * dataset matches mapped back to source records, unioned with the
   * Root-local custom emojis the core never sees.
   */
  queryFilterDict: (query: string) => FilterDict;
}

/**
 * Fills an empty match dictionary from another language. Only the default
 * entry provides it, with the English dataset it already bundles.
 */
export const SearchFallbackContext = /* @__PURE__ */ React.createContext<
  | ((
      query: string,
      dict: FilterDict,
      byUnified: Record<string, DataEmoji>,
    ) => void)
  | undefined
>(undefined);

const PickerDataContext =
  /* @__PURE__ */ React.createContext<PickerDataContextValue>({
    emojiData: {} as EmojiData,
    allEmojis: [],
    allEmojisByUnified: Object.create(null),
    customGroups: Object.create(null),
    emojiByUnified,
    activeVariationFromUnified: () => null,
    queryFilterDict: () => ({}),
  });

export function PickerDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { customEmojis, emojiData: genericEmojiData } = usePickerConfig();
  const fallback = React.useContext(SearchFallbackContext);

  useDataIdentityStabilityWarning(genericEmojiData, customEmojis);

  // Shared derivation: no per-Root JSON clone of the full dataset,
  // caller data never mutated, base index shared by dataset identity, custom
  // derivation cached separately by customEmojis identity. emojiVersion /
  // hiddenEmojis remain per-Root filtering layers elsewhere and never force
  // a base-index rebuild.
  const data = React.useMemo(
    () => getPickerDataSnapshot(genericEmojiData, customEmojis),
    [genericEmojiData, customEmojis],
  );

  const emojiByUnified = React.useCallback(
    (unified?: string): DataEmoji | undefined => {
      if (!unified) return undefined;

      const result =
        data.allEmojisByUnified[unified] ??
        data.allEmojisByUnified[withoutFe0f(unified)] ??
        data.allEmojisByUnified[unifiedWithoutSkinTone(unified)];
      return result;
    },
    [data.allEmojisByUnified],
  );

  const allCustomEmojis = React.useMemo(
    () => [
      ...(data.emojiData.emojis?.[Categories.CUSTOM] ?? []),
      ...Object.values(data.customGroups).flat(),
    ],
    [data.emojiData, data.customGroups],
  );

  const queryFilterDict = React.useCallback(
    (query: string): FilterDict => {
      const normalized = normalizeQuery(query);
      if (!normalized) {
        return Object.create(null) as FilterDict;
      }
      const run = (normalized: string) => {
        const dict: FilterDict = Object.create(null);
        const collect = (terms: string[]) => {
          for (const { unified } of matchRecords(terms, {
            emojiData: genericEmojiData,
          })) {
            const emoji = data.allEmojisByUnified[unified];
            if (emoji) dict[unified] = emoji;
          }
          for (const custom of allCustomEmojis) {
            const names = emojiNames(custom).map((name) => name.toLowerCase());
            if (matchesTerms(names, terms)) dict[custom[Keys.unified]] = custom;
          }
        };
        collect([normalized]);
        // As in searchEmojis: every word, when the phrase finds nothing. The
        // dataset and the custom emojis decide that together.
        if (!Object.keys(dict).length) collect(queryWords(normalized));
        fallback?.(normalized, dict, data.allEmojisByUnified);
        return dict;
      };
      const dict = run(normalized);
      // Nothing by that name: perhaps it asks for a skin tone. The matches
      // are then shown, and picked, in that tone.
      const toned =
        !Object.keys(dict).length &&
        splitTone(normalized, genericEmojiData?.tones);
      if (toned) {
        for (const [id, emoji] of Object.entries(run(toned.rest))) {
          const renderUnified = toneVariation(emoji.v, emoji.n, toned);
          if (renderUnified) {
            dict[id] = { ...emoji, renderUnified, q: toned.rest };
          }
        }
      }
      return dict;
    },
    [genericEmojiData, data.allEmojisByUnified, allCustomEmojis, fallback],
  );

  // Stable value identity: provider rerenders must not rerender data
  // consumers while the dataset itself is unchanged.
  const value = React.useMemo(
    () => ({
      ...data,
      emojiByUnified,
      activeVariationFromUnified,
      queryFilterDict,
    }),
    [data, emojiByUnified, queryFilterDict],
  );

  return (
    <PickerDataContext.Provider value={value}>
      {children}
    </PickerDataContext.Provider>
  );
}

export function usePickerDataContext() {
  return React.useContext(PickerDataContext);
}

export function useGetEmojisByCategory() {
  const { emojiData, emojiByUnified, customGroups } = usePickerDataContext();
  const suggestedEmojisModeConfig = useSuggestedEmojisModeConfig();
  const callerSuggestedEmojis = useSuggestedEmojisConfig();
  const [suggestedUpdated] = useUpdateSuggested();
  // Suggestions come from localStorage, which doesn't exist during SSR.
  // Read them only after mount so the first client render matches the server.
  const isMounted = useIsMounted();

  const suggested = React.useMemo(() => {
    if (!isMounted) {
      return [] as DataEmojis;
    }

    // Caller-defined suggestions fully determine contents/order while the
    // prop is present; persistence mode is ignored and nothing is written
    // to localStorage by this path.
    if (callerSuggestedEmojis !== undefined) {
      return resolveSuggestedRenderIds(callerSuggestedEmojis, (id) =>
        emojiByUnified(id),
      )
        .map((identity) => {
          const emoji = emojiByUnified(identity);
          if (!emoji) return undefined;
          return {
            ...emoji,
            renderUnified: identity,
            // Ahead of every usage band: a search ranks the user's own
            // suggestions first among equally good matches.
            [Keys.popularity]: 0,
          };
        })
        .filter(Boolean) as DataEmojis;
    }

    const suggested = getSuggested(suggestedEmojisModeConfig) ?? [];

    return suggested
      .map((s) => {
        const emoji = emojiByUnified(s.unified);
        if (!emoji) return undefined;
        return {
          ...emoji,
          fallbackUnified: s.unified,
          [Keys.popularity]: 0,
        };
      })
      .filter(Boolean) as DataEmojis;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isMounted,
    suggestedUpdated,
    suggestedEmojisModeConfig,
    callerSuggestedEmojis,
    emojiByUnified,
  ]);

  return function getEmojisByCategory(
    category: Categories,
    group?: string,
  ): DataEmojis {
    if (category === Categories.SUGGESTED) {
      return suggested;
    }

    if (category === Categories.CUSTOM && group) {
      return customGroups[group] ?? [];
    }

    return emojiData.emojis?.[category] ?? [];
  };
}
