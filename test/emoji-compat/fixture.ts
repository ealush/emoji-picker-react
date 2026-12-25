// A small dataset with invented versions beside real ones, so no test
// depends on which Unicode version is current.
//
// "New" here means newer than the image providers. These stand for emojis an
// app carries in its own data, without opting in to anything.
import type { EmojiData } from '../../src';

export const KNOWN = '1f600'; // grinning face
export const TONED = '1f44d'; // thumbs up
export const NEW = '1fadd'; // invented: no provider has it
export const NEW_TONED = '1fade'; // invented, with tones
export const NEW_TONE = '1fade-1f3fd';
export const provider = (unified: string, style: string) =>
  `https://images.test/${style}/${unified}.png`;

// Key order is the packed format's, which /cdn has to restore exactly.
type Entry = { n: string[]; u: string; v?: string[]; a: string };

const tones = (base: string) =>
  ['1f3fb', '1f3fc', '1f3fd', '1f3fe', '1f3ff'].map((t) => `${base}-${t}`);

export const data = {
  categories: {
    suggested: { category: 'suggested', name: 'Frequently Used' },
    smileys_people: { category: 'smileys_people', name: 'People' },
  },
  emojis: {
    smileys_people: [
      { n: ['grin', 'grinning face'], u: KNOWN, a: '1' },
      { n: ['thumbsup', 'thumbs up'], u: TONED, v: tones(TONED), a: '1' },
      { n: ['zorb', 'zorb face'], u: NEW, a: '99' },
      {
        n: ['wug', 'wug hand'],
        u: NEW_TONED,
        v: tones(NEW_TONED),
        a: '99.1',
      },
    ],
  },
} as unknown as EmojiData;

export const STYLES = ['apple', 'google', 'twitter', 'facebook'] as const;
