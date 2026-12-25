import * as React from 'react';
import { cx } from 'shipstyles/core';

import { ClassNames, SEARCH_RESULTS } from '../../DomUtils/classNames';
import { getLabelHeight } from '../../DomUtils/elementPositionInRow';
import { stylesheet } from '../../Stylesheet/stylesheet';
import {
  Categories,
  categoryFromCategoryConfig,
  categoryIdFromCategoryConfig,
  customGroupFromCategoryConfig,
} from '../../config/categoryConfig';
import {
  useCategoriesConfig,
  useLabels,
  useSearchOrderConfig,
} from '../../config/useConfig';
import { DataEmojis } from '../../dataUtils/DataTypes';
import { emojiCanonicalUnified } from '../../dataUtils/emojiUtils';
import { useEmojiVirtualization } from '../../hooks/useEmojiVirtualization';
import { useIsEmojiFiltered } from '../../hooks/useFilter';
import { useGridTabStop } from '../../hooks/useFocus';
import { useIsomorphicLayoutEffect } from '../../hooks/useIsomorphicLayoutEffect';
import { useRegisterRegion } from '../../hooks/useRegisterRegion';
import { useMergedRefs } from '../../primitives/nativeProps';
import { CategoryConfig } from '../../types/exposedTypes';
import { OVERSCAN_ROWS } from '../../virtualization/virtualizationHelpers';
import { useBodyRef, useEmojiListRef } from '../context/ElementRefContext';
import {
  useEmojiSizeState,
  useSearchTermState,
  useVisibleCategoriesState,
  useFilterRef,
} from '../context/PickerContext';
import {
  rankedBy,
  useCorrectedHeading,
  useGetEmojisByCategory,
} from '../context/PickerDataContext';

import { EmojiCategory } from './EmojiCategory';
import { MeasureEmoji } from './MeasureEmoji';

export function EmojiList({
  scrollTop,
  outerRef,
  className,
  nativeProps,
}: {
  scrollTop: number;
  outerRef?: React.Ref<HTMLUListElement>;
  className?: string;
  nativeProps?: Omit<
    React.HTMLAttributes<HTMLUListElement>,
    'role' | 'children' | 'className' | 'ref'
  >;
}) {
  const configured = useCategoriesConfig();
  const [searchTerm] = useSearchTermState();
  const { searchResults } = useLabels();
  const searchOrder = useSearchOrderConfig();
  const [categoryHeights, setCategoryHeights] = React.useState<{
    [key: string]: number;
  }>({});
  // Grid rows per section, from the same measurement as its height: the size
  // stored at mount goes stale when --epr-emoji-size changes.
  const [rowCounts, setRowCounts] = React.useState<{
    [key: string]: number;
  }>({});
  const EmojiListRef = useEmojiListRef();
  const BodyRef = useBodyRef();
  const [emojiSize] = useEmojiSizeState();
  const [visibleCategories] = useVisibleCategoriesState();
  const onHeightReady = React.useCallback(
    (categoryId: string, height: number, rows: number) => {
      setCategoryHeights(withEntry(categoryId, height));
      setRowCounts(withEntry(categoryId, rows));
    },
    [],
  );
  // Sections measure in layout effects that run before this list's ref is
  // attached. One synchronous pass once it is lets the first paint show
  // sized sections instead of an empty list.
  const [mounted, setMounted] = React.useState(false);
  useIsomorphicLayoutEffect(() => setMounted(true), []);
  const mergedRef = useMergedRefs(EmojiListRef, outerRef);
  const getEmojisByCategory = useGetEmojisByCategory();
  useRegisterRegion('grid', EmojiListRef);
  useGridTabStop(EmojiListRef, scrollTop);

  // While searching, results are one section ranked by relevance: the
  // category nav is inert then, and grouping would bury the best match
  // (and Enter's pick) under earlier categories. The category sections
  // stay mounted, emptied and hidden, so clearing the search restores
  // them without re-measuring.
  // Configured order breaks ties between equally good matches. Kept
  // stable across scroll renders, so the section does not re-rank.
  // Only the matches go on: the passes over this list (hidden, disallowed,
  // identity) would otherwise run over the whole dataset on every query.
  const isEmojiFiltered = useIsEmojiFiltered();
  const filterRef = useFilterRef();
  const correctedHeading = useCorrectedHeading(searchResults);
  const results = React.useMemo(
    () =>
      searchTerm
        ? configured
            .flatMap((config) => emojisOf(getEmojisByCategory, config))
            .filter((emoji) => !isEmojiFiltered(emojiCanonicalUnified(emoji)))
        : NONE,
    [searchTerm, configured, getEmojisByCategory, isEmojiFiltered],
  );
  const sections = configured.map((config) => ({
    config,
    rankBy: '',
    emojis: searchTerm ? NONE : emojisOf(getEmojisByCategory, config),
  }));
  if (searchTerm)
    sections.unshift({
      config: {
        category: SEARCH_RESULTS as Categories,
        // A corrected search says which word it shows.
        name: correctedHeading || searchResults,
      },
      rankBy:
        searchOrder === 'configured'
          ? ''
          : (rankedBy.get(filterRef.current[searchTerm]) ?? searchTerm),
      emojis: results,
    });

  const labelHeight = getLabelHeight(EmojiListRef.current);
  const viewportHeight = BodyRef.current?.clientHeight ?? 0;

  let topOffset = 0;
  let rowOffset = 0;
  // A section's offset is real once every section above it is measured.
  let positioned = true;
  // role="grid" makes screen readers switch out of virtual-cursor mode so
  // arrow keys reach the picker's keyboard handler. Each category is one
  // rowgroup of its visual rows; emoji buttons are gridcells and, as native
  // buttons, still activate with Enter and Space.
  // Virtualization keeps only some rows mounted, so each row states its
  // place (aria-rowindex) and the total is declared unknown (-1): sections
  // below may not be measured. Cells only render once those above are.
  // https://github.com/ealush/emoji-picker-react/issues/508
  // https://github.com/ealush/emoji-picker-react/issues/624
  // The list markup is kept for a backwards-compatible DOM structure;
  // the grid role override is intentional.
  return (
    <ul
      {...nativeProps}
      className={cx(styles.emojiList, className)}
      ref={mergedRef}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role
      role="grid"
      aria-rowcount={-1}
      data-epr-part="list"
    >
      <MeasureEmoji />
      {sections.map(({ config: categoryConfig, emojis, rankBy }, index) => {
        const categoryId = categoryIdFromCategoryConfig(categoryConfig);

        const currentOffset = topOffset;
        const isPositioned = positioned;
        positioned = positioned && categoryId in categoryHeights;
        const categoryHeight = categoryHeights[categoryId];
        const currentRow = rowOffset;
        if (categoryHeight) {
          topOffset += categoryHeight + labelHeight;
        }
        rowOffset += rowsIn(rowCounts, categoryId);
        // Measured offsets already place a section in view. Waiting for the
        // observer, which reports after paint, pops sections in one by one.
        const inView =
          positioned &&
          currentOffset < scrollTop + viewportHeight &&
          topOffset > scrollTop;

        return (
          <RenderCategory
            key={categoryId}
            categoryEmojis={emojis}
            categoryConfig={categoryConfig}
            rankBy={rankBy}
            topOffset={currentOffset}
            rowOffset={currentRow}
            isCategoryVisible={
              index === 0 || inView || visibleCategories.includes(categoryId)
            }
            positioned={isPositioned}
            mounted={mounted}
            onHeightReady={onHeightReady}
            // Outside a section's rendering/preload margin, scrolling
            // cannot change its cells. Keep its prop stable so it can bail.
            scrollTop={
              categoryHeight === undefined
                ? scrollTop
                : Math.max(
                    currentOffset -
                      viewportHeight -
                      (emojiSize || 40) * (OVERSCAN_ROWS + 1),
                    Math.min(
                      scrollTop,
                      currentOffset +
                        categoryHeight +
                        (emojiSize || 40) * (OVERSCAN_ROWS + 1),
                    ),
                  )
            }
          />
        );
      })}
    </ul>
  );
}

const NONE: DataEmojis = [];

// Unmeasured and empty sections count no rows.
function rowsIn(rowCounts: Record<string, number>, categoryId: string) {
  return rowCounts[categoryId] || 0;
}

// A state update that keeps the same object when nothing changed.
const withEntry =
  (key: string, value: number) => (previous: Record<string, number>) =>
    previous[key] === value ? previous : { ...previous, [key]: value };

function emojisOf(
  getEmojisByCategory: ReturnType<typeof useGetEmojisByCategory>,
  config: CategoryConfig,
): DataEmojis {
  return getEmojisByCategory(
    categoryFromCategoryConfig(config),
    customGroupFromCategoryConfig(config),
  );
}

const RenderCategory = /* @__PURE__ */ React.memo(function RenderCategory({
  categoryEmojis,
  categoryConfig,
  topOffset,
  rowOffset,
  onHeightReady,
  scrollTop,
  isCategoryVisible,
  positioned,
  mounted,
  rankBy,
}: {
  categoryEmojis: DataEmojis;
  categoryConfig: CategoryConfig;
  rankBy: string;
  topOffset: number;
  rowOffset: number;
  onHeightReady: (categoryId: string, height: number, rows: number) => void;
  scrollTop: number;
  isCategoryVisible: boolean;
  positioned: boolean;
  mounted: boolean;
}) {
  const categoryId = categoryIdFromCategoryConfig(categoryConfig);
  const reportHeight = React.useCallback(
    (height: number, rows: number) => onHeightReady(categoryId, height, rows),
    [categoryId, onHeightReady],
  );

  // The observer is the only writer of visibleCategories. When it never
  // fires (zero-height container at mount, hidden modal), no category
  // would ever render. The first category paints optimistically to break
  // the deadlock; the observer takes over from there.
  // https://github.com/ealush/emoji-picker-react/issues/469
  // https://github.com/ealush/emoji-picker-react/issues/475
  const { virtualizedCounter, emojis, dimensions, emojiCount } =
    useEmojiVirtualization({
      categoryEmojis,
      topOffset,
      onHeightReady: reportHeight,
      scrollTop,
      isCategoryVisible,
      positioned,
      mounted,
      rankBy,
    });

  return (
    <EmojiCategory
      categoryConfig={categoryConfig}
      height={dimensions?.categoryHeight}
      emojisPerRow={dimensions?.emojisPerRow}
      emojiCount={emojiCount}
      rowOffset={rowOffset}
      // Indicates that there are no visible emojis
      // Hence, the category should be hidden
      hidden={!emojis.length && virtualizedCounter === 0}
    >
      {emojis}
    </EmojiCategory>
  );
});

const styles = /* @__PURE__ */ (() =>
  stylesheet.create({
    emojiList: {
      '.': ClassNames.emojiList,
      listStyle: 'none',
      margin: '0',
      padding: '0',
    },
  }))();
