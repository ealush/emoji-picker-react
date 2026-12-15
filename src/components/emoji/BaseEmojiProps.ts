import { CustomEmoji } from '../../config/customEmojiConfig';
import { DataEmoji } from '../../dataUtils/DataTypes';
import { EmojiStyleValue } from '../../types/exposedTypes';

export type BaseEmojiProps = {
  emoji?: DataEmoji | CustomEmoji;
  emojiStyle: EmojiStyleValue;
  unified: string;
  /** Pixels, or any CSS length (e.g. a `var(--epr-*)` token). */
  size?: number | string;
  lazyLoad?: boolean;
  getEmojiUrl?: GetEmojiUrl;
  className?: string;
  /** Overrides the image alt text (e.g. to name a skin tone variation). */
  altText?: string;
};
export type GetEmojiUrl = (unified: string, style: EmojiStyleValue) => string;
