import type { ComponentType } from 'react';

import type { EmojiClickData } from 'emoji-picker-react';

export type ComposerDemo = ComponentType<{
  onEmojiClick: (data: EmojiClickData) => void;
}>;

/**
 * The slot for the composer (picker, reactions and `:` autocomplete in one
 * message box). While it is null the homepage offers no composer choice.
 * To fill it:
 *
 *   export const loadComposer = () => import('./ComposerExample');
 */
export const loadComposer: (() => Promise<{ default: ComposerDemo }>) | null =
  null;
