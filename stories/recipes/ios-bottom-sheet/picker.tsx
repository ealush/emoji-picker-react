import React from 'react';

import * as Picker from '../../../src/primitives';

import './panel.css';

// Narrow, touch-first: no Search (type-to-search is off with it), no
// section titles, 34px emojis.
export type PickerExampleProps = {
  /** The picker root: Picker.Root, or a styled() wrapper of it. */
  Root?: React.ComponentType<Picker.RootProps>;
  className?: string;
  /** Insert `emoji.emoji` into your app. Defaults to a no-op. */
  onEmojiClick?: (emoji: Picker.EmojiClickData) => void;
};

function noopEmojiClick() {}

export function PickerExample({
  Root: RootComponent = Picker.Root,
  className,
  onEmojiClick = noopEmojiClick,
}: PickerExampleProps) {
  return (
    <RootComponent
      onEmojiClick={onEmojiClick} appearance="default" className={className}>
      <div className="ios-handle" />
      <Picker.Viewport>
        <Picker.List />
      </Picker.Viewport>
      <Picker.CategoryNav />
    </RootComponent>
  );
}
