// How the checker recognises one emoji. A library may name a result by its
// character, by its name, or both, and may list other results first. Only the
// whole emoji or the whole name counts: 🧑‍🚀 is not 🚀, and "speech balloon"
// is not "balloon".
export type Query = { name: string; emoji: string };

/** The emoji on its own, not inside a longer sequence. */
export const emojiToken = ({ emoji }: Query) =>
  new RegExp(`(?<![^\\s,:])${emoji}\\ufe0f?(?![^\\s,:])`, 'u');

/** An accessible name that is this emoji: its character, or just its name. */
export const namesEmoji = (query: Query) =>
  new RegExp(`^:?${query.name}:?$|${emojiToken(query).source}`, 'iu');

/** Every emoji sequence in a label. */
export const emojisIn = (label: string): string[] =>
  label.match(
    /(?:\p{Extended_Pictographic}|\p{Regional_Indicator})(?:[\ufe0f\u200d\u{1f3fb}-\u{1f3ff}]|\p{Extended_Pictographic}|\p{Regional_Indicator})*/gu,
  ) ?? [];
