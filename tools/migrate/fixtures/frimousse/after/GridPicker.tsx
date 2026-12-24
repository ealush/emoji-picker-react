import {
  type CategoryHeaderRenderProps,
  type EmojiClickData,
  type EmojiRenderProps,
  List,
  Root,
  Search,
  useActiveEmoji,
  Viewport,
} from 'emoji-picker-react/primitives';
import * as React from 'react';

// Frimousse's `label` is the last of `names`.
const label = (names: string[]) => names[names.length - 1];

function Header({ category, ...props }: CategoryHeaderRenderProps) {
  return (
    <div {...props} className={`${props.className} grid-header`}>
      {category.name}
    </div>
  );
}

function Cell({ emoji, ...props }: EmojiRenderProps) {
  return (
    <button {...props} className={`${props.className} grid-cell`}>
      {emoji.emoji}
    </button>
  );
}

const components = { CategoryHeader: Header, Emoji: Cell };

function ActivePreview() {
  const emoji: EmojiClickData | null = useActiveEmoji();
  return (
    <output className="grid-preview">
      {emoji ? `${emoji.emoji} ${label(emoji.names)}` : 'Pick one'}
    </output>
  );
}

export function GridPicker({ onPick }: { onPick: (label: string) => void }) {
  return (
    <Root
      className="grid-picker"
      columns={8}
      cssLayer="epr"
      keepSearchFocus
      onEmojiClick={({ names }) => onPick(label(names))}
    >
      <Search className="grid-search" />
      <Viewport className="grid-viewport">
        <List components={components} />
      </Viewport>
      <ActivePreview />
    </Root>
  );
}
