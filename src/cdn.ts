// `emoji-picker-react/cdn`: the default picker without the bundled
// dataset. Pass `emojiData` (an object, or a loader such as
// `() => import('emoji-picker-react/data/emojis-en')`), or omit it to fetch
// the English dataset for this version from jsDelivr.
//
// The default is chosen here, per picker, not registered globally: the
// picker below always receives an explicit `emojiData`, so other entries
// in the same app (and this one, for them) keep their own defaults.
import * as React from 'react';

import { cdnDefaultEmojiData } from './cdn/cdnDefaultEmojiData';
import { ExportedEmoji } from './components/emoji/ExportedEmoji';
import { lookupEmojiData } from './data/defaultEmojiData';
import Picker, { type PickerProps } from './picker';

export * from './picker';
export { cdnEmojiData } from './cdn/cdnEmojiData';
export type { EmojiDataLocale } from './cdn/emojiDataLocales';

export default function EmojiPicker(props: PickerProps) {
  return React.createElement(Picker, {
    ...props,
    emojiData:
      props.emojiData === undefined ? cdnDefaultEmojiData() : props.emojiData,
  });
}

/**
 * `<Emoji />` outside a picker. It looks emojis up in the global dataset,
 * which a `/cdn`-only app does not bundle, so it starts (or joins) the
 * shared default request and renders once the dataset arrives. It renders
 * nothing until then, on the server, and if the request fails; it requests
 * again when it mounts again.
 */
export function Emoji(props: React.ComponentProps<typeof ExportedEmoji>) {
  const [, loaded] = React.useReducer((count: number) => count + 1, 0);
  const load = lookupEmojiData() ? null : cdnDefaultEmojiData();
  React.useEffect(() => {
    if (typeof load !== 'function') return;
    let live = true;
    Promise.resolve(load({})).then(
      () => live && loaded(),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [load]);
  return React.createElement(ExportedEmoji, props);
}
