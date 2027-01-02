'use client';

import * as React from 'react';

import { EmojiTextarea, type EmojiSelection } from './emoji-autocomplete';
import { EmojiPicker } from './emoji-picker';

export type EmojiComposerProps = {
  onSend: (text: string) => void;
  /** One dataset for the suggestions and the picker. Default: English. */
  emojiData?: React.ComponentProps<typeof EmojiPicker>['emojiData'] &
    React.ComponentProps<typeof EmojiTextarea>['emojiData'];
  /** Your own emojis, for the suggestions and the picker. */
  customEmojis?: React.ComponentProps<typeof EmojiTextarea>['customEmojis'];
  /** One list for the suggestions and the picker. */
  suggestedEmojis?: string[];
  onEmojiSelect?: (emoji: EmojiSelection) => void;
  label?: string;
  emojiButtonLabel?: string;
  sendLabel?: string;
  className?: string;
};

const button =
  'inline-flex h-9 items-center rounded-md border border-input px-3 text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring';

/** A message box with `:name` suggestions and a picker button. */
export function EmojiComposer({
  onSend,
  emojiData,
  customEmojis,
  suggestedEmojis,
  onEmojiSelect,
  label = 'Message',
  emojiButtonLabel = 'Add emoji',
  sendLabel = 'Send',
  className,
}: EmojiComposerProps) {
  const [text, setText] = React.useState('');
  const [picking, setPicking] = React.useState(false);
  const area = React.useRef<HTMLTextAreaElement>(null);
  const trigger = React.useRef<HTMLButtonElement>(null);
  // A blurred textarea keeps its selection, so a pick lands at the caret.
  const insertion = React.useRef<number | null>(null);

  React.useLayoutEffect(() => {
    if (insertion.current === null) return;
    area.current!.focus();
    area.current!.setSelectionRange(insertion.current, insertion.current);
    insertion.current = null;
  }, [text]);

  function send() {
    if (!text.trim()) return;
    onSend(text.trim());
    setText('');
  }

  return (
    <div
      className={['relative grid gap-2', className].filter(Boolean).join(' ')}
    >
      <EmojiTextarea
        ref={area}
        rows={2}
        aria-label={label}
        placeholder={label}
        value={text}
        onValueChange={setText}
        emojiData={emojiData}
        customEmojis={customEmojis}
        suggestedEmojis={suggestedEmojis}
        onEmojiSelect={onEmojiSelect}
        onKeyDown={(event) => {
          if (
            event.key === 'Enter' &&
            !event.shiftKey &&
            !event.nativeEvent.isComposing &&
            // Safari ends the composition first, then sends this Enter.
            event.keyCode !== 229
          ) {
            event.preventDefault();
            send();
          }
        }}
      />
      <div className="flex justify-end gap-2">
        <button
          ref={trigger}
          type="button"
          className={button}
          aria-label={emojiButtonLabel}
          aria-expanded={picking}
          onClick={() => setPicking(!picking)}
        >
          ☺
        </button>
        <button type="button" className={button} onClick={send}>
          {sendLabel}
        </button>
      </div>
      {picking && (
        <div
          className="absolute bottom-full right-0 z-50 mb-1 rounded-lg border border-border shadow-md"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setPicking(false);
              trigger.current?.focus();
            }
          }}
        >
          <EmojiPicker
            autoFocusSearch
            emojiData={emojiData}
            customEmojis={customEmojis}
            suggestedEmojis={suggestedEmojis}
            onEmojiClick={(data) => {
              const node = area.current!;
              const start = node.selectionStart;
              const picked = data.isCustom ? `:${data.sourceId}:` : data.emoji;
              insertion.current = start + picked.length;
              setText(
                text.slice(0, start) + picked + text.slice(node.selectionEnd),
              );
              setPicking(false);
              onEmojiSelect?.(data);
            }}
          />
        </div>
      )}
    </div>
  );
}
