import {
  Empty,
  List,
  LoadError,
  Loading,
  Root,
  Search,
  Viewport,
} from 'emoji-picker-react/primitives';
import * as React from 'react';

export function BasicPicker({ onPick }: { onPick: (text: string) => void }) {
  return (
    <Root
      className="basic-picker"
      columns={9}
      cssLayer="epr"
      keepSearchFocus
      onEmojiClick={({ emoji }) => onPick(emoji)}
    >
      <Search />
      <Viewport>
        <Loading>Loading…</Loading>
        <LoadError />
        <Empty>No emoji found.</Empty>
        <List />
      </Viewport>
    </Root>
  );
}
