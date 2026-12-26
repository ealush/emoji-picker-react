import '../custom.css';
import { getEmojiByUnified } from 'emoji-picker-react/data';
import {
  type CategoryHeaderRenderProps,
  type EmojiRenderProps,
  Empty,
  List,
  LoadError,
  Loading,
  Root,
  Search,
  SkinTone,
  SkinTones,
  useSkinTone,
  Viewport,
} from 'emoji-picker-react/primitives';
import * as React from 'react';

function Cell({ emoji, ...props }: EmojiRenderProps) {
  return (
    <button {...props} className={`${props.className} my-cell`}>
      {emoji.emoji}
    </button>
  );
}
function Header({ category, ...props }: CategoryHeaderRenderProps) {
  return (
    <div {...props} className={`${props.className} my-header`}>
      {category.name}
    </div>
  );
}
const components = { Emoji: Cell, CategoryHeader: Header };

// Frimousse's useSkinTone('👋') also returns these; ours returns [tone, setTone].
const WAVES: [SkinTones, string][] = [
  [SkinTones.NEUTRAL, '👋'],
  [SkinTones.LIGHT, '👋🏻'],
  [SkinTones.MEDIUM_LIGHT, '👋🏼'],
  [SkinTones.MEDIUM, '👋🏽'],
  [SkinTones.MEDIUM_DARK, '👋🏾'],
  [SkinTones.DARK, '👋🏿'],
];
function ToneMenu() {
  const [skinTone, setSkinTone] = useSkinTone();
  return (
    <div role="radiogroup" aria-label="Skin tone" className="tones">
      {WAVES.map(([tone, emoji]) => (
        <button
          key={tone}
          type="button"
          role="radio"
          aria-checked={tone === skinTone}
          aria-label={tone}
          onClick={() => setSkinTone(tone)}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

export function CustomPicker() {
  const [picked, setPicked] = React.useState({ emoji: '👋', unified: '1f44b' });
  const details = getEmojiByUnified(picked.unified);
  return (
    <div>
      <Root
        className="my-picker"
        columns={8}
        cssLayer="epr"
        keepSearchFocus
        onEmojiClick={(data) => setPicked(data)}
      >
        <Search />
        <ToneMenu />
        <Viewport>
          <Loading>Loading…</Loading>
          <LoadError />
          <Empty>{({ search }) => <>Nothing for “{search}”</>}</Empty>
          <List components={components} />
        </Viewport>
        <SkinTone />
      </Root>
      <p data-testid="custom-picked">
        {picked.emoji} {details?.name}
      </p>
    </div>
  );
}
