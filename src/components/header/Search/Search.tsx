import * as React from 'react';

import { cx } from '../../../Stylesheet/runtime';
import { stylesheet } from '../../../Stylesheet/stylesheet';
import { SearchInput } from '../../../primitives/SearchInput';
import { useDefaultAppearance } from '../../../primitives/appearance';
import { filterPrimitiveProps } from '../../../primitives/nativeProps';
import type { SearchProps } from '../../../primitives/types';
import Flex from '../../Layout/Flex';
import Relative from '../../Layout/Relative';

import { BtnClearSearch } from './BtnClearSearch';
import { IcnSearch } from './IcnSearch';

export function SearchContainer({
  children,
  inputProps,
  inputRef,
}: {
  inputProps?: SearchProps['inputProps'];
  inputRef?: SearchProps['inputRef'];
  children?: React.ReactNode;
} = {}) {
  return (
    <Flex className={cx(styles.overlay)}>
      <Search inputProps={inputProps} inputRef={inputRef} />

      {children}
    </Flex>
  );
}

export function Search({
  inputProps,
  inputRef,
}: {
  inputProps?: SearchProps['inputProps'];
  inputRef?: SearchProps['inputRef'];
} = {}) {
  const appearance = useDefaultAppearance();
  // The managed region and the standalone native-input primitive share
  // the same controller, registration and accessible announcements.
  const safe = filterPrimitiveProps(
    (inputProps ?? {}) as Record<string, unknown>,
    [
      'type',
      'value',
      'defaultValue',
      'onChange',
      'autoFocus',
      'placeholder',
      'aria-controls',
    ],
  );
  const { className, ...rest } = safe;
  return (
    <Relative className={cx(styles.searchContainer)}>
      <SearchInput
        {...rest}
        className={cx(
          styles.inputGeometry,
          appearance && styles.search,
          className as string | undefined,
        )}
        ref={inputRef}
      />
      {appearance && <IcnSearch />}
      <BtnClearSearch />
    </Relative>
  );
}

const styles = /* @__PURE__ */ (() =>
  stylesheet.create({
    overlay: {
      padding: 'var(--epr-header-padding)',
      zIndex: 'var(--epr-header-overlay-z-index)',
    },
    searchContainer: {
      '.': 'epr-search-container',
      flex: '1',
      display: 'block',
      minWidth: '0',
    },
    inputGeometry: {
      padding: 'var(--epr-search-input-padding)',
      height: 'var(--epr-search-input-height)',
      width: '100%',
    },
    search: {
      outline: 'none',
      transition: 'all 0.2s ease-in-out',
      color: 'var(--epr-search-input-text-color)',
      borderRadius: 'var(--epr-search-input-border-radius)',
      backgroundColor: 'var(--epr-search-input-bg-color)',
      border: '1px solid var(--epr-search-border-color)',
      ':focus': {
        backgroundColor: 'var(--epr-search-input-bg-color-active)',
        border:
          '1px solid var(--epr-search-border-color-active, var(--epr-highlight-color, Highlight))',
      },
      '@media (forced-colors: active)': {
        ':focus': { outline: '2px solid Highlight' },
      },
      '::placeholder': {
        color:
          'var(--epr-search-input-placeholder-color, var(--epr-text-color, GrayText))',
      },
    },
  }))();
