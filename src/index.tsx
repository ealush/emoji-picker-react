// The batteries-included entry promises synchronous access to the English
// dataset. The primitives entry intentionally leaves this unregistered so
// compositions can load it on demand; the CDN entry fetches it.
import './data/registerDefaultEmojiData';

import EmojiPicker from './picker';

export * from './picker';
export default EmojiPicker;
