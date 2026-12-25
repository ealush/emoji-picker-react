// Skin-tone words in a query: "woman vampire medium", "dark skin tone thumbs
// up". Only used when a search would otherwise find nothing.

// Light to dark, in code point order from U+1F3FB.
const ENGLISH = ['light', 'medium light', 'medium', 'medium dark', 'dark'];
// Also while the words "skin tone" are still being typed.
const SUFFIXES = [
  '',
  ' skin',
  ' skin t',
  ' skin to',
  ' skin ton',
  ' skin tone',
];
// Written without spaces between words.
const UNSPACED = /[\u3040-\u9fff]/;

export interface ToneQuery {
  /** The query without its skin-tone words. */
  rest: string;
  /** The tone's code point. */
  tone: string;
  /** The tone was one ordinary word: `light`, `medium dark`. */
  bare: boolean;
}

/**
 * Splits a normalized query that starts or ends with a skin tone. `names`
 * are the dataset's own five phrases, light to dark; English always works.
 */
export function splitTone(
  query: string,
  names: readonly string[] = [],
): ToneQuery | undefined {
  // Same length as the query, so positions carry over.
  const spaced = query.replace(/-/g, ' ');
  const phrases = ENGLISH.flatMap((name, i) =>
    SUFFIXES.map((suffix) => [name + suffix, i] as const),
  )
    .concat(names.map((name, i) => [name.toLowerCase().replace(/-/g, ' '), i]))
    // "medium light" before "light".
    .sort((a, b) => b[0].length - a[0].length);

  for (const [phrase, i] of phrases) {
    const whole = (next: string) =>
      !next || /[\s,:]/.test(next) || UNSPACED.test(phrase);
    const start = spaced.length - phrase.length;
    const rest =
      spaced.endsWith(phrase) && whole(spaced.charAt(start - 1))
        ? query.slice(0, start)
        : spaced.startsWith(phrase) && whole(spaced.charAt(phrase.length))
          ? query.slice(phrase.length)
          : undefined;
    if (rest !== undefined) {
      const words = rest.replace(/^[\s,:]+|[\s,:]+$/g, '');
      return words
        ? {
            rest: words,
            tone: (0x1f3fb + i).toString(16),
            bare: ENGLISH.includes(phrase),
          }
        : undefined;
    }
  }
  return undefined;
}

/**
 * The variation of a match with the asked tone and no other, if it has one.
 * "light" and "dark" are also ordinary words, so beside a bare one the rest
 * must be the emoji's whole name, in any order: "light up" is no thumbs up.
 */
export function toneVariation(
  variations: readonly string[] | undefined,
  names: readonly string[],
  { rest, tone, bare }: ToneQuery,
): string | undefined {
  if (bare) {
    // The display name is the last one.
    const words = (text: string) =>
      text
        .split(/[\s:]+/)
        .sort()
        .join(' ');
    if (words(names[names.length - 1].toLowerCase()) !== words(rest)) return;
  }
  return variations?.find((id) => {
    const tones = id.toLowerCase().match(/1f3f[b-f]/g);
    return tones?.every((each) => each === tone);
  });
}
