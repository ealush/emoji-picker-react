import EmojiPicker from 'emoji-picker-react';
import * as React from 'react';

// An emoji-mart custom category becomes a `group` on each emoji.
const customEmojis = [
  {
    id: 'shipit',
    names: ['deploy', 'Ship it'],
    imgUrl: '/shipit.svg',
    group: 'Team',
  },
];

export function CustomPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <EmojiPicker
      customEmojis={customEmojis}
      autoFocusSearch={false}
      // For a custom emoji, `emoji` is its id and `imageUrl` its image.
      onEmojiClick={(emoji) =>
        onPick(`${emoji.emoji} ${emoji.isCustom ? emoji.imageUrl : ''}`)
      }
    />
  );
}
