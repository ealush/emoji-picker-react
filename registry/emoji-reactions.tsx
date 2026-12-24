'use client';

import * as React from 'react';
import * as Picker from 'emoji-picker-react/primitives';

export type EmojiReactionsProps = Omit<
  Picker.RootProps,
  'children' | 'onEmojiClick' | 'onReactionClick'
> & {
  /** A reaction from the bar, or a pick from the expanded picker. */
  onEmojiSelect: (emoji: Picker.EmojiClickData) => void;
};

const button =
  'inline-flex size-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring';

const components: Picker.PickerComponents = {
  Emoji: ({ emoji, className, ...props }) => (
    <button
      {...props}
      className={[className, button, emoji.isActive && 'bg-accent']
        .filter(Boolean)
        .join(' ')}
    />
  ),
};

/**
 * A compact reaction bar whose plus button expands into the full picker.
 * Set `reactions` to choose the bar's emoji, `allowExpandReactions={false}`
 * for a fixed set.
 */
export const EmojiReactions = React.forwardRef<
  HTMLElement,
  EmojiReactionsProps
>(function EmojiReactions(
  { onEmojiSelect, onReactionsModeChange, className, style, ...props },
  ref,
) {
  const [compact, setCompact] = React.useState(
    props.reactionsDefaultOpen ?? true,
  );
  return (
    <Picker.Root
      components={components}
      reactionsDefaultOpen
      {...props}
      ref={ref}
      onEmojiClick={onEmojiSelect}
      onReactionClick={onEmojiSelect}
      onReactionsModeChange={(open) => {
        setCompact(open);
        onReactionsModeChange?.(open);
      }}
      className={[
        'max-w-full border border-border bg-popover text-popover-foreground shadow-md',
        '[&_[data-epr-part=reactions]]:m-0 [&_[data-epr-part=reactions]]:flex [&_[data-epr-part=reactions]]:h-full [&_[data-epr-part=reactions]]:list-none [&_[data-epr-part=reactions]]:items-center [&_[data-epr-part=reactions]]:justify-between [&_[data-epr-part=reactions]]:px-2',
        compact
          ? 'h-12 w-fit min-w-[280px] rounded-full'
          : 'h-[368px] w-[324px] rounded-lg',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={
        {
          '--epr-bg-color': 'var(--popover)',
          '--epr-text-color': 'var(--muted-foreground)',
          '--epr-hover-bg-color': 'var(--accent)',
          '--epr-highlight-color': 'var(--ring)',
          '--epr-picker-border-color': 'var(--border)',
          '--epr-emoji-size': '24px',
          ...style,
        } as React.CSSProperties
      }
    >
      <Picker.Reactions />
      <Picker.Panel className="min-h-0 gap-2">
        <div className="px-2 pt-2">
          <Picker.SearchInput className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </div>
        <Picker.Viewport className="min-h-0">
          <Picker.List />
          <Picker.Empty className="p-6 text-center text-sm text-muted-foreground" />
          <Picker.Loading className="p-6 text-center text-sm text-muted-foreground" />
          <Picker.LoadError className="p-6 text-center text-sm" />
        </Picker.Viewport>
      </Picker.Panel>
    </Picker.Root>
  );
});
