import data from '@emoji-mart/data';
import Picker from '@emoji-mart/react';
import * as React from 'react';

export function BasicPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <Picker
      data={data}
      theme="dark"
      set="native"
      skin={3}
      perLine={8}
      previewPosition="none"
      onEmojiSelect={(emoji: { native: string }) => onPick(emoji.native)}
    />
  );
}
