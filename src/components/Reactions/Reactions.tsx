import * as React from 'react';
import { cx } from 'shipstyles/core';

import { stylesheet } from '../../Stylesheet/stylesheet';
import {
  MOUSE_EVENT_SOURCE,
  useEmojiStyleConfig,
  useReactionsConfig,
  useAllowExpandReactions,
  useGetEmojiUrlConfig,
  useLabels,
} from '../../config/useConfig';
import { DataEmoji } from '../../dataUtils/DataTypes';
import { resolveEntryId } from '../../dataUtils/suggestedEmojis';
import { useIsEmojiDisallowed } from '../../hooks/useDisallowedEmojis';
import { useMouseDownHandlers } from '../../hooks/useMouseDownHandlers';
import { useRegisterRegion } from '../../hooks/useRegisterRegion';
import { useEmojiDataState } from '../../hooks/useResolvedEmojiData';
import { LoadError } from '../../primitives/LoadError';
import { Loading } from '../../primitives/Loading';
import { useDefaultAppearance } from '../../primitives/appearance';
import { usePickerComponents } from '../../primitives/components';
import {
  filterPrimitiveProps,
  useMergedRefs,
} from '../../primitives/nativeProps';
import { useRootScope } from '../../primitives/scope';
import { EmojiStyle } from '../../types/exposedTypes';
import { useReactionsRef } from '../context/ElementRefContext';
import {
  useEmojisThatFailedToLoadState,
  useReactionsModeState,
  useRequestNativeProbe,
} from '../context/PickerContext';
import { usePickerDataContext } from '../context/PickerDataContext';
import { ClickableEmoji } from '../emoji/Emoji';

import { BtnPlus } from './BtnPlus';

// Memoized: a direct child of the per-keystroke-rerendering Root aside.
// Props never change (none); context slices resubscribe on real changes,
// so typing never rerenders the bar while reactions state is untouched.
export type ReactionsProps = Omit<
  React.HTMLAttributes<HTMLUListElement>,
  'role' | 'children' | 'dangerouslySetInnerHTML'
>;
const ReactionsImpl = /* @__PURE__ */ React.forwardRef<
  HTMLUListElement,
  ReactionsProps
>(function Reactions(allProps: ReactionsProps, ref) {
  const { className, ...props } = allProps;
  const inScope = useRootScope('Reactions');
  const appearance = useDefaultAppearance();
  const { Emoji: CustomEmoji } = usePickerComponents();
  const decorated = appearance && !CustomEmoji;
  const [reactionsOpen] = useReactionsModeState();
  const ReactionsRef = useReactionsRef();
  const mergedRef = useMergedRefs(ref, ReactionsRef);
  const reactions = useReactionsConfig();
  useMouseDownHandlers(ReactionsRef, MOUSE_EVENT_SOURCE.REACTIONS);
  const emojiStyle = useEmojiStyleConfig();
  const allowExpandReactions = useAllowExpandReactions();
  const getEmojiUrl = useGetEmojiUrlConfig();
  const { emojiByUnified } = usePickerDataContext();
  const labels = useLabels();
  const isEmojiDisallowed = useIsEmojiDisallowed();
  const requestNativeProbe = useRequestNativeProbe();
  // As in the grid: an image that did not load leaves no broken icon.
  const [failedToLoad] = useEmojisThatFailedToLoadState();
  const isUnavailable = (emoji: DataEmoji, unified: string) =>
    failedToLoad.has(unified) ||
    ((emojiStyle === EmojiStyle.NATIVE || emoji.o) &&
      isEmojiDisallowed(emoji, unified));
  const { loading, error } = useEmojiDataState();
  // Filled while rendering: every reaction, including ones the version
  // prediction hid, gets an exact native glyph check.
  const shown: string[] = [];
  React.useEffect(() => requestNativeProbe(shown));

  // Registered before the closed-mode early return so collapsing the full
  // picker registers the bar and expanding unregisters it.
  useRegisterRegion('reactions', ReactionsRef, [reactionsOpen]);

  if (!inScope || !reactionsOpen) {
    return null;
  }

  return (
    <ul
      {...filterPrimitiveProps(props, ['role'])}
      className={cx(styles.list, className)}
      ref={mergedRef}
      aria-label={labels.reactions}
      data-epr-part="reactions"
    >
      {reactions.map((reaction, index) => {
        // Reaction identifiers use the same shared Root lookup as the
        // picker, normalized case-insensitively.
        const raw =
          typeof reaction === 'string' ? reaction.trim().toLowerCase() : '';
        // Emoji characters resolve like suggestedEmojis entries.
        const normalized = resolveEntryId(raw, emojiByUnified) || raw;
        const emoji = normalized ? emojiByUnified(normalized) : undefined;
        if (emoji) shown.push(normalized);

        if (!emoji || isUnavailable(emoji, normalized)) {
          return null;
        }

        return (
          <li key={`${index}:${normalized}`} data-epr-part="reaction">
            <ClickableEmoji
              emoji={emoji as DataEmoji}
              emojiStyle={emojiStyle}
              unified={normalized}
              showVariations={false}
              className={cx(decorated && styles.emojiButton)}
              buttonClassName={cx(decorated && styles.reactionButton)}
              noBackground
              getEmojiUrl={getEmojiUrl}
            />
          </li>
        );
      })}
      {
        // Nothing resolved: the dataset is loading or failed (Loading and
        // LoadError render only then). The Panel holding the picker's own
        // is hidden and inert while the bar is open, and cannot be opened
        // with allowExpandReactions={false}, so the bar shows them itself.
        loading || error ? (
          <li>
            <Loading />
            <LoadError />
          </li>
        ) : null
      }
      {allowExpandReactions ? (
        <li>
          <BtnPlus />
        </li>
      ) : null}
    </ul>
  );
});
export const Reactions = /* @__PURE__ */ React.memo(ReactionsImpl);

const styles = /* @__PURE__ */ (() =>
  stylesheet.create({
    list: {
      listStyle: 'none',
      margin: '0',
      padding: '0 5px',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      height: '100%',
    },
    reactionButton: {
      // Every picker button sets outline: none, and reaction buttons also
      // suppress the focus background, so keyboard focus was invisible.
      // Focus mirrors the hover treatment (scale plus a soft circular
      // wash, no outline ring): the scale transform on the inner image
      // alone is clipped by the button's overflow: hidden, and does
      // nothing on inline native emoji, so the button itself carries the
      // effect. Scoped to the reactions bar so grid focus treatment is
      // untouched.
      // https://github.com/ealush/emoji-picker-react/issues/473
      ':focus-visible': {
        transform: 'scale(1.2)',
        transition:
          'background-color 0.2s, transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.5)',
        backgroundColor: 'var(--epr-hover-bg-color-reduced-opacity)',
        borderRadius: '50%',
        outline: 'none',
      },
      // Forced colors drop that wash. Outside the button: inside it, the
      // backplate behind a native emoji covers the ring.
      '@media (forced-colors: active)': {
        // The offset replaces the grid's inset one, which this button shares.
        ':focus': { outline: '2px solid Highlight', outlineOffset: '0' },
      },
    },
    emojiButton: {
      ':hover': {
        transform: 'scale(1.2)',
      },
      ':focus': {
        transform: 'scale(1.2)',
      },
      ':active': {
        transform: 'scale(1.1)',
      },
      transition: 'transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.5)',
    },
  }))();
