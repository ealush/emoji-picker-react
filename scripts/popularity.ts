// Search breaks ties between equally good matches by how often each emoji
// is used, so "heart" lists ❤️ before the other hearts. Usage comes from a
// snapshot of emojitracker (scripts/emojiPopularity.json); skin-tone
// variants count toward their base emoji. The 100 most used emojis get `p`:
// 1 for the top 10, 2 for the next 20, 3 for the rest. Ranking every emoji
// costs ~2.5 kB brotli in each dataset, exact ranks for the top 100 ~370 B,
// these three bands ~190 B, with the same first results in search. Flags
// and holiday emoji are left unranked: their use follows the news and the
// calendar (🎄 ranked 32nd in December), not general demand.
// Kept free of side effects so tests can import it.
import type { CleanEmoji } from './constants';

export type UsageRanking = [emoji: string, count: number][];

// The last rank of each band.
const BANDS = [10, 30, 100];

const UNRANKED_CATEGORIES = new Set(['flags']);

// Christmas, Halloween, Diwali, Hanukkah, Lunar New Year and the Japanese
// seasonal festivals.
const HOLIDAY_EMOJIS = new Set(
  [
    '1f384', // Christmas tree
    '1f385', // Santa Claus
    '1f936', // Mrs. Claus
    '1f9d1-200d-1f384', // Mx Claus
    '2603', // snowman
    '26c4', // snowman without snow
    '1f383', // jack-o-lantern
    '1fa94', // diya lamp
    '1f54e', // menorah
    '1f9e7', // red envelope
    '1f96e', // moon cake
    '1f38d', // pine decoration
    '1f38e', // Japanese dolls
    '1f38f', // carp streamer
    '1f390', // wind chime
    '1f391', // moon viewing ceremony
    '1f38b', // tanabata tree
  ].map(key),
);

/** A comparable form of a code point sequence: lowercase, no fe0f, no leading zeros. */
function key(unified: string): string {
  return unified
    .toLowerCase()
    .split('-')
    .filter((point) => point !== 'fe0f')
    .map((point) => parseInt(point, 16).toString(16))
    .join('-');
}

function unifiedOf(emoji: string): string {
  return Array.from(emoji, (char) => char.codePointAt(0)!.toString(16)).join(
    '-',
  );
}

/** Sets `p` on the 100 most used emojis in `emojis`, in place. */
export function assignPopularity(
  emojis: Record<string, CleanEmoji[]>,
  ranking: UsageRanking,
): void {
  const byKey = new Map<string, CleanEmoji>();
  for (const [category, list] of Object.entries(emojis)) {
    if (UNRANKED_CATEGORIES.has(category)) continue;
    for (const emoji of list) {
      if (HOLIDAY_EMOJIS.has(key(emoji.u))) continue;
      for (const unified of [emoji.u, ...(emoji.v ?? [])])
        byKey.set(key(unified), emoji);
    }
  }

  const usage = new Map<CleanEmoji, number>();
  for (const [char, count] of ranking) {
    const emoji = byKey.get(key(unifiedOf(char)));
    if (emoji) usage.set(emoji, (usage.get(emoji) ?? 0) + count);
  }

  [...usage]
    .sort(([, a], [, b]) => b - a)
    .slice(0, BANDS[BANDS.length - 1])
    .forEach(([emoji], index) => {
      emoji.p = BANDS.findIndex((last) => index < last) + 1;
    });
}
