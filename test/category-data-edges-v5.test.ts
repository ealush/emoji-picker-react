// A dataset may list a category without describing it.
import { describe, expect, it } from 'vitest';

import { mergeCategoriesConfig } from '../src/config/categoryConfig';
import { SuggestionMode } from '../src/types/exposedTypes';

const described = (value: unknown) =>
  ({
    emojis: {},
    categories: {
      smileys_people: value,
      suggested: value,
      suggested_recent: value,
      preview_mood: value,
    },
  }) as never;

describe.each([null, undefined])(
  'emojiData.categories entries of %s',
  (value) => {
    it.each([undefined, SuggestionMode.RECENT])(
      'keep the default names (mode %s)',
      (suggestionMode) => {
        const listed = ['suggested', 'smileys_people'] as never;
        for (const user of [undefined, listed]) {
          expect(
            mergeCategoriesConfig(user, { suggestionMode }, described(value)),
          ).toEqual(mergeCategoriesConfig(user, { suggestionMode }));
        }
      },
    );
  },
);
