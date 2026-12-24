// Generated from stories/recipes/github-reactions by scripts/portDesigns.mts.
// Do not edit; change the recipe and run `npm run designs`.
import React from 'react';

import EmojiPicker from 'emoji-picker-react';

// GitHub's fixed reaction set. allowExpandReactions={false} makes the
// compact bar terminal: there is no "+" and no full picker.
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
      allowExpandReactions={false}
      reactions={[
        '1f44d',
        '1f44e',
        '1f604',
        '1f389',
        '1f615',
        '2764-fe0f',
        '1f680',
        '1f440',
      ]}
    />
  );
}
