import { Meta } from '@storybook/react-vite';
import React from 'react';

import EmojiPicker, { EmojiStyle, Props } from '../../src';
import en from '../../src/data/emojis';
import { withNativeOnly } from '../../src/nativeOnly';

const meta = {
  title: 'Picker/Native Only',
  component: EmojiPicker,
} satisfies Meta<typeof EmojiPicker>;

export default meta;

export const OptedIn = (args: Props) => (
  <EmojiPicker
    {...args}
    emojiData={withNativeOnly(en)}
    emojiStyle={EmojiStyle.NATIVE}
  />
);
