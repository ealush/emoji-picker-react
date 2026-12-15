import { render } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import EmojiPicker, { EmojiStyle } from '../src';
import { basePickerConfig, mergeConfig } from '../src/config/config';

// Wrappers forward optional props as `undefined`; that must mean "not
// provided", never "replace the default with undefined" (#630).
describe('undefined props keep their defaults', () => {
  it('mergeConfig ignores undefined entries and still applies real overrides', () => {
    const base = basePickerConfig();
    const config = mergeConfig({
      hiddenEmojis: undefined,
      reactions: undefined,
      categoryIcons: undefined,
      customEmojis: undefined,
      width: 400,
    });
    expect(config.hiddenEmojis).toEqual(base.hiddenEmojis);
    expect(config.reactions).toEqual(base.reactions);
    expect(config.categoryIcons).toEqual(base.categoryIcons);
    expect(config.customEmojis).toEqual(base.customEmojis);
    expect(config.width).toBe(400);
  });

  it('previewConfig entries forwarded as undefined keep their defaults too', () => {
    const base = basePickerConfig();
    const { previewConfig } = mergeConfig({
      previewConfig: {
        defaultEmoji: undefined,
        defaultCaption: undefined,
        showPreview: false,
      },
    });
    expect(previewConfig.defaultEmoji).toBe(base.previewConfig.defaultEmoji);
    expect(previewConfig.defaultCaption).toBe(
      base.previewConfig.defaultCaption,
    );
    expect(previewConfig.showPreview).toBe(false);
  });

  it('the picker mounts with every reported prop forwarded as undefined', () => {
    // The ErrorBoundary swallows the crash, so the symptom is an empty
    // picker: assert the default reactions actually render.
    render(
      <EmojiPicker
        emojiStyle={EmojiStyle.NATIVE}
        hiddenEmojis={undefined}
        reactions={undefined}
        reactionsDefaultOpen
        categoryIcons={undefined}
        customEmojis={undefined}
      />,
    );
    expect(
      document.querySelectorAll('[data-epr-part="reaction"]').length,
    ).toBeGreaterThan(0);
  });
});
