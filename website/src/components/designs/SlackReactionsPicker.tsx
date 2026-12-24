// Generated from stories/recipes/slack-reactions by scripts/portDesigns.mts.
// Do not edit; change the recipe and run `npm run designs`.
import React from 'react';

import EmojiPicker from 'emoji-picker-react';

// The default picker in reactions mode with Slack's common reaction set.
// The "+" expands to the full picker in place.
export type PickerExampleProps = {
  /** The picker root: EmojiPicker, or a styled() wrapper of it. */
  Root?: React.ComponentType<Omit<React.ComponentProps<typeof EmojiPicker>, 'theme'>>;
  className?: string;
  /** Insert `emoji.emoji` into your app. Defaults to a no-op. */
  onEmojiClick?: React.ComponentProps<typeof EmojiPicker>['onEmojiClick'];
};

function noopEmojiClick() {}

export function PickerExample({
  Root: RootComponent = EmojiPicker,
  className,
  onEmojiClick = noopEmojiClick,
}: PickerExampleProps) {
  return (
    <RootComponent
      onEmojiClick={onEmojiClick}
      className={className}
      reactionsDefaultOpen
      reactions={['2705', '1f440', '1f64c', '1f525', '1f389', '1f44d']}
      width={420}
      height={380}
    />
  );
}
