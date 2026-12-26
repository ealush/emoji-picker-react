// When does the text before the caret ask for an emoji? Pure: no React, no
// DOM, no imports.

export type EmojiQuery = {
  /** Text after the colon, up to the caret (may contain single spaces). */
  query: string;
  /** Characters from the colon to the caret: what an insertion replaces. */
  length: number;
};

const MAX_WORDS = 3;
const MAX_LENGTH = 40;

// The colon must start the text or follow whitespace or an opening bracket
// or quote. That alone rejects `10:30`, `http://`, `me@x.com:`, `\:smile`
// and `::`.
const OPENING = /[\s([{"'“‘]/u;
// Two letters or digits (or `+1`) before anything opens, so `:D` and `:)`
// stay smileys.
const START = /^(\p{L}[\p{L}\p{M}\p{N}_+'’-]|\p{N}{2}|\+1)/u;
// A newline, a second space or sentence punctuation ends the query.
const END = /[\n\r\t:.,;!?()[\]{}<>"“”/\\@#]| {2}/u;

export function findEmojiQuery(textBeforeCaret: string): EmojiQuery | null {
  const colon = textBeforeCaret.lastIndexOf(':');
  if (colon < 0) return null;
  if (colon > 0 && !OPENING.test(textBeforeCaret.charAt(colon - 1)))
    return null;
  const query = textBeforeCaret.slice(colon + 1);
  if (query.length > MAX_LENGTH || !START.test(query) || END.test(query)) {
    return null;
  }
  if (query.trim().split(' ').length > MAX_WORDS) return null;
  return { query, length: query.length + 1 };
}
