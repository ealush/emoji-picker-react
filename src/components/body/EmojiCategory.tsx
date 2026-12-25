import * as React from 'react';
import { cx } from 'shipstyles/core';

import { ClassNames } from '../../DomUtils/classNames';
import { currentCell } from '../../DomUtils/selectors';
import {
  commonInteractionStyles,
  commonStyles,
  stylesheet,
} from '../../Stylesheet/stylesheet';
import {
  categoryIdFromCategoryConfig,
  categoryNameFromCategoryConfig,
} from '../../config/categoryConfig';
import { useDefaultAppearance } from '../../primitives/appearance';
import { CategoryConfig } from '../../types/exposedTypes';

import { useListComponents } from './listComponents';

type Props = Readonly<{
  categoryConfig: CategoryConfig;
  children: React.ReactNode;
  hidden?: boolean;
  hiddenOnSearch?: boolean;
  height?: number;
  emojisPerRow?: number;
  emojiCount?: number;
  /** Grid rows above this category, so rows keep their place in the grid. */
  rowOffset?: number;
}>;

export function EmojiCategory({
  categoryConfig,
  children,
  hidden,
  hiddenOnSearch,
  height,
  emojisPerRow,
  emojiCount,
  rowOffset = 0,
}: Props) {
  const appearance = useDefaultAppearance();
  const categoryName = categoryNameFromCategoryConfig(categoryConfig);
  const categoryId = categoryIdFromCategoryConfig(categoryConfig);
  const { CategoryHeader } = useListComponents();
  // One role="row" per visual row, as the grid pattern expects; unmeasured
  // cells share the first one.
  const rows: React.ReactElement<{
    index: number;
    unified: string;
    style?: { top?: number };
  }>[][] = [];
  (children as (typeof rows)[number]).forEach((cell) => {
    const row = Math.floor(cell.props.index / emojisPerRow!) || 0;
    (rows[row] = rows[row] || []).push(cell);
  });

  const ref = React.useRef<HTMLDivElement>(null);

  return (
    <li
      className={cx(
        styles.category,
        hidden && commonStyles.hidden,
        hiddenOnSearch && commonInteractionStyles.hiddenOnSearch,
      )}
      data-epr-part="category"
      data-epr-category={categoryId}
      role="rowgroup"
      aria-label={categoryName}
    >
      {CategoryHeader ? (
        <CategoryHeader
          className={cx(styles.label, appearance && styles.labelAppearance)}
          aria-hidden
          data-epr-part="category-label"
          category={{ id: categoryId, name: categoryName }}
        >
          {categoryName}
        </CategoryHeader>
      ) : (
        // Visual only: the rowgroup already carries the category name, and
        // a heading is not an allowed child of a grid rowgroup.
        <h2
          className={cx(styles.label, appearance && styles.labelAppearance)}
          aria-hidden
          data-epr-part="category-label"
        >
          {categoryName}
        </h2>
      )}
      <div
        className={cx(styles.categoryContent)}
        style={{ height }}
        ref={ref}
        data-epr-part="category-content"
        data-epr-emojis-per-row={emojisPerRow}
        data-epr-emoji-count={emojiCount}
      >
        {rows.map((row, index) => (
          // A row without a label is named from all of its cells, which
          // VoiceOver then reads on focus moves (issue #624). A word joiner
          // names it silently: the category name here could repeat on every
          // move, and browsers ignore a blank label.
          <div
            key={index}
            role="row"
            aria-rowindex={rowOffset + index + 1}
            aria-label={'\u2060'}
            style={{ ...rowStyle, marginTop: row[0].props.style?.top }}
          >
            {row}
          </div>
        ))}
      </div>
      <KeepCellFocus content={ref} rows={rows} />
    </li>
  );
}

// A cell that changes visual row (new column count, reordered recents) is
// remounted under its new row. Removing a focused element sends focusout with
// no next target, which a popover reads as focus leaving it. So before React
// commits, focus waits on the category, inside the picker, and returns to the
// same emoji afterwards. A class: hooks have no "before the commit".
class KeepCellFocus extends React.Component<{
  content: React.RefObject<HTMLDivElement | null>;
  rows: { props: { unified: string } }[][];
}> {
  getSnapshotBeforeUpdate() {
    const content = this.props.content.current!;
    const cell = content.querySelector<HTMLElement>('[data-epr-unified]:focus');
    if (!cell) return null;
    const next = this.props.rows.findIndex((row) =>
      row?.some((each) => each.props.unified === cell.dataset.eprUnified),
    );
    const row = cell.closest('[role="row"]')!;
    if (next === Array.prototype.indexOf.call(content.children, row))
      return null;
    content.tabIndex = -1;
    content.focus({ preventScroll: true });
    return cell;
  }

  componentDidUpdate(_: unknown, __: unknown, cell: HTMLElement | null) {
    const content = this.props.content.current!;
    // Never take focus back from wherever it has moved since.
    if (!cell || !content.matches(':focus')) return;
    const next = currentCell(content, cell);
    if (next) {
      next.focus({ preventScroll: true });
      content.removeAttribute('tabindex');
    }
  }

  render() {
    return null;
  }
}

// A box over its visual row, so assistive technology and host styles see the
// row where it is. It stays static (inline, so a host rule cannot position
// it): cells keep the content box as their containing block and coordinates.
const rowStyle: React.CSSProperties = {
  gridArea: '1 / 1 / 2 / -1',
  alignSelf: 'start',
  position: 'static',
  height: 'var(--epr-emoji-fullsize)',
};

const styles = /* @__PURE__ */ (() =>
  stylesheet.create({
    category: {
      '.': ClassNames.category,
      minHeight:
        'calc(var(--epr-emoji-fullsize) + var(--epr-category-label-height))',
      position: 'relative',
    },
    categoryContent: {
      '.': ClassNames.categoryContent,
      display: 'grid',
      gridGap: '0',
      gridTemplateColumns: 'repeat(auto-fill, var(--epr-emoji-fullsize))',
      justifyContent: 'space-between',
      margin: 'var(--epr-category-padding)',
      position: 'relative',
    },
    label: {
      '.': ClassNames.label,
      alignItems: 'center',
      display: 'flex',
      height: 'var(--epr-category-label-height)',
      margin: '0',
      padding: 'var(--epr-category-label-padding)',
      position: 'sticky',
      top: '0',
      width: '100%',
      zIndex: 'var(--epr-category-label-z-index)',
    },
    labelAppearance: {
      '.': 'epr-category-label-appearance',
      // @ts-ignore - backdropFilter is not recognized.
      backdropFilter: 'blur(3px)',
      backgroundColor: 'var(--epr-category-label-bg-color)',
      color: 'var(--epr-category-label-text-color)',
      fontSize: '16px',
      fontWeight: 'bold',
      textTransform: 'capitalize',
    },
  }))();
