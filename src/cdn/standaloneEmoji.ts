import * as React from 'react';

import { usePickerDataContext } from '../components/context/PickerDataContext';
import { ExportedEmoji } from '../components/emoji/ExportedEmoji';
import { lookupEmojiData } from '../data/defaultEmojiData';
import { emojiByUnified } from '../dataUtils/emojiSelectors';

import { cdnDefaultEmojiData } from './cdnDefaultEmojiData';

/**
 * `<Emoji />`. Inside a picker (a custom cell, for example) it renders from
 * that picker's dataset and never requests anything. Outside one it looks
 * emojis up in the global dataset, which a `/cdn`-only app does not bundle,
 * so it starts (or joins) the shared default request and renders once the
 * dataset arrives. It renders nothing until then, on the server, and if the
 * request fails; it requests again when it mounts again.
 */
export function Emoji(props: React.ComponentProps<typeof ExportedEmoji>) {
  const [, loaded] = React.useReducer((count: number) => count + 1, 0);
  // Outside any picker the data context is its default, whose lookup is
  // the global one.
  const standalone = usePickerDataContext().emojiByUnified === emojiByUnified;
  const load = !standalone || lookupEmojiData() ? null : cdnDefaultEmojiData();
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
