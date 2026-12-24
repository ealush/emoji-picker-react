import * as React from 'react';

import { cx } from '../Stylesheet/runtime';
import { stylesheet } from '../Stylesheet/stylesheet';
import { useLabels } from '../config/useConfig';
import { useEmojiDataState } from '../hooks/useResolvedEmojiData';

import { useDefaultAppearance } from './appearance';
import { filterPrimitiveProps } from './nativeProps';
import { useRootScope } from './scope';
import type { LoadErrorProps } from './types';

/** Recoverable dataset failure; custom children receive error and retry. */
export const LoadError = /* @__PURE__ */ React.forwardRef<
  HTMLDivElement,
  LoadErrorProps
>(function LoadError({ children, className, ...props }, ref) {
  const appearance = useDefaultAppearance();
  const inScope = useRootScope('LoadError');
  const { error, retry } = useEmojiDataState();
  const labels = useLabels();
  if (!inScope || !error) return null;
  return (
    <div
      {...filterPrimitiveProps(props, ['role'])}
      ref={ref}
      role="alert"
      data-epr-part="load-error"
      // Unstyled primitives keep their own layout: no classes without the
      // default appearance.
      className={cx(appearance && styles.box, className) || undefined}
    >
      {typeof children === 'function'
        ? children({ error, retry })
        : (children ?? (
            <>
              <div>{labels.loadingError}</div>
              <button
                type="button"
                onClick={retry}
                className={cx(appearance && styles.retry) || undefined}
              >
                {labels.retryLoading}
              </button>
            </>
          ))}
    </div>
  );
});

// The look of Loading's box, so both states sit in the same place.
const styles = /* @__PURE__ */ (() =>
  stylesheet.create({
    box: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '0.5em',
      padding: 'var(--epr-horizontal-padding)',
      color: 'var(--epr-text-color)',
      fontSize: 'var(--epr-preview-text-size)',
    },
    retry: {
      font: 'inherit',
      color: 'inherit',
      padding: '0.25em 0.75em',
      background: 'var(--epr-search-input-bg-color)',
      border: '1px solid var(--epr-picker-border-color)',
      borderRadius: 'var(--epr-picker-border-radius)',
    },
  }))();
