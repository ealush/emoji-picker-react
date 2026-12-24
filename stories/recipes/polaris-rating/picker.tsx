import React from 'react';

import { Categories } from '../../../src/primitives';
import * as Picker from '../../../src/primitives';

// `categories` narrows the picker to one section; CategoryNav would hide
// itself with a single tab, so it is simply not rendered.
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
      onEmojiClick={onEmojiClick}
      appearance="default"
      className={className}
      categories={[Categories.SMILEYS_PEOPLE]}
      autoFocusSearch={false}
    >
      <Picker.Viewport>
        <Picker.List />
      </Picker.Viewport>
    </RootComponent>
  );
}
