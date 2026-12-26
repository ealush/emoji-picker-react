import '../custom.css';
import {
  EmojiPicker,
  useEmojiDetails,
  useSkinTone,
  type EmojiPickerListComponents,
} from 'frimousse';
import * as React from 'react';

const components: Partial<EmojiPickerListComponents> = {
  Row: ({ children, ...props }) => (
    <div {...props} className="my-row">
      {children}
    </div>
  ),
  Emoji: ({ emoji, ...props }) => (
    <button {...props} className="my-cell">
      {emoji.emoji}
    </button>
  ),
  CategoryHeader: ({ category, ...props }) => (
    <div {...props} className="my-header">
      {category.label}
    </div>
  ),
};

function ToneMenu() {
  const [skinTone, setSkinTone, variations] = useSkinTone('👋');
  return (
    <div role="radiogroup" aria-label="Skin tone" className="tones">
      {variations.map((v) => (
        <button
          key={v.skinTone}
          type="button"
          role="radio"
          aria-checked={v.skinTone === skinTone}
          aria-label={v.skinTone}
          onClick={() => setSkinTone(v.skinTone)}
        >
          {v.emoji}
        </button>
      ))}
    </div>
  );
}

export function CustomPicker() {
  const [picked, setPicked] = React.useState('👋');
  const details = useEmojiDetails(picked);
  return (
    <div>
      <EmojiPicker.Root
        className="my-picker"
        columns={8}
        sticky={false}
        onEmojiSelect={({ emoji }) => setPicked(emoji)}
      >
        <EmojiPicker.Search />
        <ToneMenu />
        <EmojiPicker.Viewport>
          <EmojiPicker.Loading>Loading…</EmojiPicker.Loading>
          <EmojiPicker.Empty>
            {({ search }) => <>Nothing for “{search}”</>}
          </EmojiPicker.Empty>
          <EmojiPicker.List components={components} />
        </EmojiPicker.Viewport>
        <EmojiPicker.SkinToneSelector emoji="👋" className="cycle" />
      </EmojiPicker.Root>
      <p data-testid="custom-picked">
        {picked} {details?.label}
      </p>
    </div>
  );
}
