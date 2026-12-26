import EmojiPicker, { SkinTones } from 'emoji-picker-react';
import * as React from 'react';

export function BasicPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <EmojiPicker
      colorScheme="dark"
      emojiStyle="native"
      defaultSkinTone={SkinTones.MEDIUM_LIGHT}
      columns={8}
      previewConfig={{ showPreview: false }}
      autoFocusSearch={false}
      onEmojiClick={(emoji) => onPick(emoji.emoji)}
    />
  );
}
