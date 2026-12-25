import emojiDataSource from 'emoji-datasource/emoji.json';
import { describe, expect, it } from 'vitest';

import {
  imageSets,
  PROVIDERS,
  type SourceRecord,
} from '../scripts/imageMetadata';
import { getSupportedEmojiStyles, hasEmojiImage } from '../src/availability';

const source = emojiDataSource as unknown as SourceRecord[];

describe('image availability', () => {
  it('answers exactly what every emoji-datasource flag says', () => {
    const differences: string[] = [];
    for (const record of source)
      for (const entry of [
        record,
        ...Object.values(record.skin_variations ?? {}),
      ])
        for (const provider of PROVIDERS)
          if (
            hasEmojiImage(entry.unified, provider) !==
            !!entry[`has_img_${provider}`]
          )
            differences.push(`${entry.unified} ${provider}`);
    expect(differences).toEqual([]);
  });

  it('reads any spelling, and native as Apple', () => {
    expect(hasEmojiImage('261D-FE0F', 'google')).toBe(true);
    expect(hasEmojiImage('00a9-fe0f', 'facebook')).toBe(false);
    expect(hasEmojiImage('00a9-fe0f', 'native')).toBe(true);
    expect(getSupportedEmojiStyles('00a9-fe0f')).toEqual([
      'apple',
      'google',
      'twitter',
    ]);
    expect(hasEmojiImage('1f600', 'aple' as 'apple')).toBe(false);
    expect(hasEmojiImage('1f600', undefined as unknown as 'apple')).toBe(false);
    // Drawn by nobody, and unknown.
    expect(getSupportedEmojiStyles('1facd')).toEqual([]);
    expect(getSupportedEmojiStyles('party')).toEqual([]);
  });

  it('follows a new release from its flags alone (simulated Emoji 19)', () => {
    const release = (unified: string, google: boolean): SourceRecord => ({
      unified,
      has_img_apple: true,
      has_img_google: google,
      has_img_twitter: google,
      has_img_facebook: false,
    });
    const before = imageSets(source);
    const after = imageSets([
      ...source,
      release('1FBA0', true),
      release('1FBA1', false),
    ]);
    const added = (now: string[], then: string[]) =>
      now.filter((key) => !then.includes(key));
    expect(added(after.drawn, before.drawn)).toEqual(['1fba0', '1fba1']);
    expect(added(after.missing.facebook, before.missing.facebook)).toEqual([
      '1fba0',
      '1fba1',
    ]);
    expect(added(after.missing.google, before.missing.google)).toEqual([
      '1fba1',
    ]);
    expect(added(after.missing.apple, before.missing.apple)).toEqual([]);
  });
});
