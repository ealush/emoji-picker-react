// The registry ships copies of the demo's autocomplete files.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

describe('registry autocomplete files', () => {
  test.each(['findEmojiQuery.ts', 'useEmojiAutocomplete.ts'])(
    '%s matches the composer demo',
    (file) => {
      expect(readFileSync(`registry/${file}`, 'utf8')).toBe(
        readFileSync(`demo/composer/src/autocomplete/${file}`, 'utf8'),
      );
    },
  );
});
