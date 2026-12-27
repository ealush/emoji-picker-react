import * as React from 'react';
import { useEffect } from 'react';
import { cx } from 'shipstyles/core';

import { ClassNames } from '../../DomUtils/classNames';
import { focusElement } from '../../DomUtils/focusElement';
import { getActiveElement } from '../../DomUtils/getActiveElement';
import {
  allUnifiedFromEmojiElement,
  buttonFromTarget,
  currentCell,
  elementHeight,
  emojiTrueOffsetTop,
  emojiTruOffsetLeft,
  VisibleEmojiSelector,
} from '../../DomUtils/selectors';
import { darkMode, stylesheet } from '../../Stylesheet/stylesheet';
import { PickerLabels, SKIN_TONE_LABEL_KEYS } from '../../config/config';
import {
  useEmojiStyleConfig,
  useGetEmojiUrlConfig,
  useLabels,
  useVariationsDisabledConfig,
} from '../../config/useConfig';
import skinToneVariations from '../../data/skinToneVariations';
import { DataEmoji } from '../../dataUtils/DataTypes';
import {
  emojiHasVariations,
  emojiName,
  emojiToneMenu,
} from '../../dataUtils/emojiUtils';
import { useIsEmojiDisallowed } from '../../hooks/useDisallowedEmojis';
import { useDefaultAppearance } from '../../primitives/appearance';
import { EmojiStyle, SkinTones } from '../../types/exposedTypes';
import {
  useAnchoredEmojiRef,
  useBodyRef,
  useSetAnchoredEmojiRef,
  useVariationPickerRef,
} from '../context/ElementRefContext';
import {
  useEmojiVariationPickerState,
  useRequestNativeProbe,
} from '../context/PickerContext';
import { ClickableEmoji } from '../emoji/Emoji';
import { TRIANGLE_ICON as SVGTriangle } from '../icons/svgIcons';

enum Direction {
  Up,
  Down,
}

// eslint-disable-next-line complexity
export function EmojiVariationPicker() {
  const appearance = useDefaultAppearance();
  const AnchoredEmojiRef = useAnchoredEmojiRef();
  const VariationPickerRef = useVariationPickerRef();
  const [emoji, setEmoji] = useEmojiVariationPickerState();
  const emojiStyle = useEmojiStyleConfig();
  const variationsDisabled = useVariationsDisabledConfig();
  const labels = useLabels();
  const isEmojiDisallowed = useIsEmojiDisallowed();

  const { getTop, getMenuDirection } =
    useVariationPickerTop(VariationPickerRef);
  const setAnchoredEmojiRef = useSetAnchoredEmojiRef();
  const getPointerStyle = usePointerStyle(VariationPickerRef);
  const getEmojiUrl = useGetEmojiUrlConfig();

  const button = buttonFromTarget(AnchoredEmojiRef.current);

  const visible = Boolean(
    emoji &&
    !variationsDisabled &&
    button &&
    (emojiStyle !== EmojiStyle.NATIVE ||
      !isEmojiDisallowed(
        emoji,
        allUnifiedFromEmojiElement(button).unified ?? undefined,
      )) &&
    emojiHasVariations(emoji) &&
    button.classList.contains(ClassNames.emojiHasVariations),
  );

  // Turning variations off closes an open menu, so Escape goes back to the host.
  useEffect(() => {
    if (variationsDisabled && emoji) setEmoji(null);
  }, [variationsDisabled, emoji, setEmoji]);

  // Opened from a focused emoji, focus moves to the first option. It
  // returns to that emoji when the menu closes with focus inside it
  // (Escape, a selection): the removed option leaves focus nowhere.
  useEffect(() => {
    const anchor = AnchoredEmojiRef.current;
    if (!visible || !anchor) {
      return;
    }
    if (getActiveElement() === anchor) {
      focusElement(
        VariationPickerRef.current?.querySelector<HTMLElement>(
          VisibleEmojiSelector,
        ) ?? null,
      );
    }
    const category = anchor.closest(`.${ClassNames.category}`);
    return () => {
      const active = getActiveElement();
      if (!active || active === document.body || active.shadowRoot) {
        currentCell(category, anchor)?.focus({ preventScroll: true });
      }
    };
  }, [VariationPickerRef, visible, AnchoredEmojiRef]);

  // Tones are checked when the menu opens, not for every grid cell.
  const requestNativeProbe = useRequestNativeProbe();
  useEffect(() => {
    if (visible && emoji) {
      requestNativeProbe(emojiToneMenu(emoji));
    }
  }, [requestNativeProbe, visible, emoji]);

  let top, pointerStyle;

  if (!visible && AnchoredEmojiRef.current) {
    setAnchoredEmojiRef(null);
  } else {
    top = getTop();
    pointerStyle = getPointerStyle();
  }

  return (
    <div
      ref={VariationPickerRef}
      data-epr-part="variation-picker"
      data-epr-open={visible ? '' : undefined}
      className={variationClassName(appearance, visible, getMenuDirection())}
      style={{ top }}
    >
      {visible && emoji
        ? emojiToneMenu(emoji)
            .filter(
              (unified) =>
                emojiStyle !== EmojiStyle.NATIVE ||
                !isEmojiDisallowed(emoji, unified),
            )
            .map((unified) => (
              <ClickableEmoji
                key={unified}
                emoji={emoji}
                unified={unified}
                emojiStyle={emojiStyle}
                showVariations={false}
                getEmojiUrl={getEmojiUrl}
                ariaLabel={variationName(emoji, unified, labels)}
              />
            ))
        : null}
      {appearance && (
        <div className={cx(styles.pointer)} style={pointerStyle} />
      )}
    </div>
  );
}

// Names each option by its tone(s), or every option announces as the base
// emoji ("thumbs up" six times). Multi-person sequences can mix two tones
// ("people holding hands" light + dark), so every distinct modifier is
// named; the base entry carries none and is the neutral one.
function variationName(
  emoji: DataEmoji,
  unified: string,
  labels: PickerLabels,
): string {
  // Caller datasets may spell code points in uppercase.
  const tones = unified
    .toLowerCase()
    .split('-')
    .filter(
      (part, index, parts): part is SkinTones =>
        skinToneVariations.includes(part as SkinTones) &&
        parts.indexOf(part) === index,
    );
  return [emojiName(emoji)]
    .concat(
      (tones.length ? tones : [SkinTones.NEUTRAL]).map(
        (tone) => labels[SKIN_TONE_LABEL_KEYS[tone]],
      ),
    )
    .join(', ');
}

function variationClassName(
  appearance: boolean,
  visible: boolean,
  direction: Direction,
) {
  return cx(
    styles.geometry,
    appearance && styles.variationPicker,
    appearance && direction === Direction.Down && styles.pointingUp,
    visible && styles.visibleGeometry,
    appearance && visible && styles.visible,
  );
}

function usePointerStyle(
  VariationPickerRef: React.RefObject<HTMLElement | null>,
) {
  const AnchoredEmojiRef = useAnchoredEmojiRef();
  return function getPointerStyle() {
    const style: React.CSSProperties = {};
    if (!VariationPickerRef.current) {
      return style;
    }

    if (AnchoredEmojiRef.current) {
      const button = buttonFromTarget(AnchoredEmojiRef.current);

      const offsetLeft = emojiTruOffsetLeft(button);

      if (!button) {
        return style;
      }

      // half of the button
      style.left = offsetLeft + button?.clientWidth / 2;
    }

    return style;
  };
}

function useVariationPickerTop(
  VariationPickerRef: React.RefObject<HTMLElement | null>,
) {
  const AnchoredEmojiRef = useAnchoredEmojiRef();
  const BodyRef = useBodyRef();
  let direction = Direction.Up;

  return {
    getMenuDirection,
    getTop,
  };

  function getMenuDirection() {
    return direction;
  }

  function getTop() {
    direction = Direction.Up;
    let emojiOffsetTop = 0;

    if (!VariationPickerRef.current) {
      return 0;
    }

    const height = elementHeight(VariationPickerRef.current);

    if (AnchoredEmojiRef.current) {
      const bodyRef = BodyRef.current;
      const button = buttonFromTarget(AnchoredEmojiRef.current);

      const buttonHeight = elementHeight(button);

      emojiOffsetTop = emojiTrueOffsetTop(button);

      const scrollTop = bodyRef?.scrollTop ?? 0;

      if (scrollTop > emojiOffsetTop - height) {
        direction = Direction.Down;
        emojiOffsetTop += buttonHeight + height;
      }
    }

    return emojiOffsetTop - height;
  }
}

const styles = /* @__PURE__ */ (() =>
  stylesheet.create({
    geometry: {
      '.': ClassNames.variationPicker,
      position: 'absolute',
      right: '15px',
      left: '15px',
      padding: '5px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-around',
      opacity: '0',
      visibility: 'hidden',
      pointerEvents: 'none',
      top: '-100%',
      height: 'var(--epr-emoji-variation-picker-height)',
      zIndex: 'var(--epr-skin-variation-picker-z-index)',
    },
    variationPicker: {
      '.': ClassNames.variationPicker,
      boxShadow: '0px 2px 5px rgba(0, 0, 0, 0.2)',
      borderRadius: '3px',
      border: '1px solid var(--epr-picker-border-color)',
      background: 'var(--epr-emoji-variation-picker-bg-color)',
      transform: 'scale(0.9)',
      transition: 'transform 0.1s ease-out, opacity 0.2s ease-out',
    },
    visibleGeometry: {
      opacity: '1',
      visibility: 'visible',
      pointerEvents: 'all',
    },
    visible: {
      transform: 'scale(1)',
    },
    pointingUp: {
      '.': 'pointing-up',
      transformOrigin: 'center 0%',
      transform: 'scale(0.9)',
    },
    '.pointing-up': {
      pointer: {
        top: '0',
        transform: 'rotate(180deg) translateY(100%) translateX(18px)',
      },
    },
    pointer: {
      '.': 'epr-emoji-pointer',
      content: '',
      position: 'absolute',
      width: '25px',
      height: '15px',
      backgroundRepeat: 'no-repeat',
      backgroundPosition: '0 0',
      backgroundSize: '50px 15px',
      top: '100%',
      transform: 'translateX(-18px)',
      backgroundImage: `url("${SVGTriangle}")`,
    },
    ...darkMode('pointer', {
      backgroundPosition: '-25px 0',
    }),
  }))();
