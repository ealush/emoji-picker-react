import { ReactNode, useEffect } from 'react';
import * as React from 'react';

import { useBodyRef } from '../components/context/ElementRefContext';
import {
  useActiveSkinToneState,
  useRequestNativeProbe,
  useFilterRef,
} from '../components/context/PickerContext';
import { ClickableEmoji } from '../components/emoji/Emoji';
import {
  useEmojiStyleConfig,
  useGetEmojiUrlConfig,
  useLazyLoadEmojisConfig,
  useSkinTonesDisabledConfig,
  useVariationsDisabledConfig,
} from '../config/useConfig';
import { searchRank } from '../data-core/search';
import { DataEmoji, DataEmojis } from '../dataUtils/DataTypes';
import { emojiCanonicalUnified, emojiUnified } from '../dataUtils/emojiUtils';
import { EmojiStyle } from '../types/exposedTypes';
import {
  getEmojiPositionStyle,
  shouldVirtualize,
  isJustBelowViewport,
} from '../virtualization/virtualizationHelpers';

import { preloadEmoji } from './preloadEmoji';
import { useCategoryHeight } from './useCategoryHeight';
import { useIsEmojiDisallowed } from './useDisallowedEmojis';
import { useIsEmojiHidden } from './useIsEmojiHidden';
import { useIsomorphicLayoutEffect } from './useIsomorphicLayoutEffect';

export function useEmojiVirtualization({
  categoryEmojis,
  topOffset,
  onHeightReady,
  scrollTop,
  isCategoryVisible,
  positioned,
  mounted,
  rankBy,
}: {
  categoryEmojis: DataEmojis;
  topOffset: number;
  onHeightReady: (height: number) => void;
  scrollTop: number;
  isCategoryVisible: boolean;
  /** Whether topOffset is final; unmeasured sections above shift it. */
  positioned: boolean;
  /** Whether the list's ref is attached, so sections can measure. */
  mounted: boolean;
  /** A search query: list the emojis best match first. */
  rankBy?: string;
}) {
  const isEmojiHidden = useIsEmojiHidden();
  const filterRef = useFilterRef();
  const lazyLoadEmojis = useLazyLoadEmojisConfig();
  const emojiStyle = useEmojiStyleConfig();
  const [activeSkinTone] = useActiveSkinToneState();
  const isEmojiDisallowed = useIsEmojiDisallowed();
  const getEmojiUrl = useGetEmojiUrlConfig();
  const skinTonesDisabled = useSkinTonesDisabledConfig();
  const variationsDisabled = useVariationsDisabledConfig();
  const showVariations = !skinTonesDisabled && !variationsDisabled;
  const BodyRef = useBodyRef();
  const requestNativeProbe = useRequestNativeProbe();
  // Native glyphs checked exactly: the cells this pass renders (visible
  // rows plus virtualization's margin rows), nothing else.
  const probe: string[] = [];
  const preloads: DataEmoji[] = [];
  const [committed, setCommitted] = React.useState(false);

  // A section shows each rendered emoji once. Recents can hold the same
  // emoji under two tones (e.g. neutral and medium); the active tone
  // renders both as one identity, which must not be listed or keyed twice.
  const emojisToPush = React.useMemo(() => {
    const rendered = new Set<string>();
    // Entries are keyed by canonical ID, not the recent's tone.
    const matchOf = (emoji: DataEmoji) =>
      rankBy
        ? filterRef.current[rankBy]?.[emojiCanonicalUnified(emoji)]
        : undefined;
    // A search that asked for a skin tone shows its matches in it, unless the
    // app turned skin tones off.
    const listed = categoryEmojis.map((emoji) => {
      const match = matchOf(emoji);
      return match?.q && !skinTonesDisabled
        ? { ...emoji, renderUnified: match.renderUnified }
        : emoji;
    });
    const shown = listed.filter((emoji) => {
      const isDisallowed = isEmojiDisallowed(emoji);
      const { hidden } = isEmojiHidden(emoji);

      if (hidden || isDisallowed) {
        return false;
      }
      const unified = emojiUnified(emoji, activeSkinTone);
      if (rendered.has(unified)) {
        return false;
      }
      rendered.add(unified);
      return true;
    });
    // Stable: equally good matches keep their listed order.
    return rankBy
      ? shown
          .map((emoji) => {
            const match = matchOf(emoji);
            return {
              emoji,
              rank: searchRank(
                // The names it matched by: English ones after a fallback.
                { n: (match ?? emoji).n, p: emoji.p },
                match?.q ?? rankBy,
              ),
            };
          })
          .sort((a, b) => a.rank - b.rank)
          .map(({ emoji }) => emoji)
      : shown;
  }, [
    categoryEmojis,
    activeSkinTone,
    isEmojiHidden,
    isEmojiDisallowed,
    rankBy,
    filterRef,
    skinTonesDisabled,
  ]);

  const dimensions = useCategoryHeight(
    emojisToPush.length,
    isCategoryVisible && positioned,
    mounted,
  );

  // Guarantee a render even when a hidden picker has no measurement cell.
  // A passive update avoids flushing all observer effects before first paint.
  useEffect(() => {
    if (!dimensions) setCommitted(true);
  }, [dimensions]);

  useIsomorphicLayoutEffect(() => {
    if (dimensions) {
      onHeightReady(dimensions.categoryHeight);
    }
  }, [dimensions, onHeightReady, emojisToPush.length]);

  const isVirtualized = (style: { top: number } | undefined) =>
    dimensions &&
    BodyRef.current &&
    shouldVirtualize({
      scrollTop,
      clientHeight: BodyRef.current?.clientHeight ?? 0,
      topOffset,
      style,
      dimensions,
    });

  const needsPreload = (style: { top: number } | undefined) =>
    emojiStyle !== EmojiStyle.NATIVE &&
    dimensions &&
    style &&
    isJustBelowViewport(
      topOffset + style.top,
      scrollTop + (BodyRef.current?.clientHeight ?? 0),
      dimensions.emojiSize,
    );

  const waitingForLayout =
    (!committed && !dimensions) ||
    ((!dimensions || !positioned) && BodyRef.current?.clientWidth);

  // MeasureEmoji supplies geometry before cells are built. Layout-free
  // environments can render after the first commit without measurements.
  const emojis = waitingForLayout
    ? []
    : emojisToPush.reduce((accumulator, emoji, index) => {
        const style = getEmojiPositionStyle(dimensions, index);

        if (isVirtualized(style)) {
          if (needsPreload(style)) preloads.push(emoji);
          return accumulator;
        }

        if (!isCategoryVisible) {
          return accumulator;
        }

        const unified = emojiUnified(emoji, activeSkinTone);
        // Wait for layout: an unmeasured pass renders a whole category, and
        // while sections above are unmeasured this one renders off-screen
        // cells as if it were at the top.
        if (dimensions && positioned) probe.push(unified);
        accumulator.push(
          <ClickableEmoji
            showVariations={showVariations}
            key={unified}
            emoji={emoji}
            unified={unified}
            emojiStyle={emojiStyle}
            lazyLoad={lazyLoadEmojis}
            getEmojiUrl={getEmojiUrl}
            style={{
              ...style,
              position: 'absolute',
            }}
            index={index}
            // Grid semantics (issue #508): each emoji is a cell of its
            // category row; native button activation is kept.
            role="gridcell"
          />,
        );
        return accumulator;
      }, [] as ReactNode[]);

  // Every commit: requests for already-checked glyphs are free.
  useEffect(() => requestNativeProbe(probe));
  // Image requests belong to committed work, never an abandoned render.
  // The proximity and cache checks run synchronously, without per-cell timers.
  // Only the image a nearby cell will render is fetched: every skin tone of
  // every nearby cell is hundreds of requests per scroll and long frames on
  // slow devices. Focusing a cell (useOnFocus) fetches its variations.
  useEffect(() => {
    preloads.forEach((emoji) =>
      preloadEmoji(
        getEmojiUrl,
        emoji,
        emojiStyle,
        emojiUnified(emoji, activeSkinTone),
      ),
    );
  });

  return {
    virtualizedCounter: emojisToPush.length - emojis.length,
    emojis,
    dimensions,
    emojiCount: emojisToPush.length,
  };
}
