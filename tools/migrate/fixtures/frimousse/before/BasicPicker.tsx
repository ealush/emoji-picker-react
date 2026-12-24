import { EmojiPicker } from 'frimousse';
import * as React from 'react';

export function BasicPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <EmojiPicker.Root
      className="basic-picker"
      onEmojiSelect={({ emoji }) => onPick(emoji)}
    >
      <EmojiPicker.Search />
      <EmojiPicker.Viewport>
        <EmojiPicker.Loading>Loading…</EmojiPicker.Loading>
        <EmojiPicker.Empty>No emoji found.</EmojiPicker.Empty>
        <EmojiPicker.List />
      </EmojiPicker.Viewport>
    </EmojiPicker.Root>
  );
}
