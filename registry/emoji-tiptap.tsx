'use client';

// `:name` suggestions in Tiptap: the ProseMirror plugin as an extension.
import * as React from 'react';
import { Extension } from '@tiptap/core';

import { useProseMirrorEmojiSuggestions } from './emoji-prosemirror';
import type { EmojiSuggestionsOptions } from './emoji-suggestions';

export function useTiptapEmojiSuggestions(
  options: EmojiSuggestionsOptions = {},
) {
  const { plugin, list } = useProseMirrorEmojiSuggestions(options);
  const [extension] = React.useState(() =>
    Extension.create({
      name: 'emojiSuggestions',
      // Ahead of the keymaps, so Enter picks instead of splitting the line.
      priority: 1000,
      addProseMirrorPlugins: () => [plugin],
    }),
  );
  return { extension, list };
}
