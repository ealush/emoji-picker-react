import { EmojiPicker, type EmojiPickerListComponents } from 'frimousse';
import * as React from 'react';

const components: Partial<EmojiPickerListComponents> = {
  CategoryHeader: ({ category, ...props }) => (
    <div {...props} className="grid-header">
      {category.label}
    </div>
  ),
  Row: ({ children, ...props }) => (
    <div {...props} className="grid-row">
      {children}
    </div>
  ),
  Emoji: ({ emoji, ...props }) => (
    <button {...props} className="grid-cell">
      {emoji.emoji}
    </button>
  ),
};

export function GridPicker({ onPick }: { onPick: (label: string) => void }) {
  return (
    <EmojiPicker.Root
      className="grid-picker"
      columns={8}
      onEmojiSelect={({ label }) => onPick(label)}
    >
      <EmojiPicker.Search className="grid-search" />
      <EmojiPicker.Viewport className="grid-viewport">
        <EmojiPicker.List components={components} />
      </EmojiPicker.Viewport>
      <EmojiPicker.ActiveEmoji>
        {({ emoji }) => (
          <output className="grid-preview">
            {emoji ? `${emoji.emoji} ${emoji.label}` : 'Pick one'}
          </output>
        )}
      </EmojiPicker.ActiveEmoji>
    </EmojiPicker.Root>
  );
}
