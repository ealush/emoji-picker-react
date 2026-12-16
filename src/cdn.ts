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
