import Picker from 'emoji-picker-react';
import * as Primitives from 'emoji-picker-react/primitives';
import { searchEmojis } from 'emoji-picker-react/data';
import type { EmojiData } from 'emoji-picker-react/data';
import es from 'emoji-picker-react/data/emojis-es';
import fr from 'emoji-picker-react/data/emojis-fr';
import esLegacy from 'emoji-picker-react/dist/data/emojis-es';

const a: EmojiData = es;
const b: EmojiData = fr;
const c: EmojiData = esLegacy;
void Picker;
void Primitives;
void searchEmojis;
void a;
void b;
void c;

// The CDN entry: same picker, emojiData from an object or a loader.
import CdnPicker, { cdnEmojiData } from 'emoji-picker-react/cdn';
import type {
  EmojiDataLoader,
  EmojiDataLocale,
  PickerProps,
} from 'emoji-picker-react/cdn';
const cdnLoader: EmojiDataLoader = cdnEmojiData('fr');
const locale: EmojiDataLocale = 'zh-hant';
void cdnEmojiData(locale);
// @ts-expect-error a locale the package does not ship
void cdnEmojiData('xx');
const cdnProps: PickerProps = { emojiData: cdnLoader };
const cdnObject: PickerProps = { emojiData: es };
void CdnPicker;
void cdnProps;
void cdnObject;
