import { cleanup, render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import EmojiPicker, {
  Categories,
  SkinTonePickerLocation,
  type CategoriesValue,
  type CategoryConfig,
  type CategoryIcons,
  type EmojiData,
  type PickerProps,
  type SkinTonePickerLocationValue,
  type SkinTones,
  type SkinToneChangeHandler,
} from '../../src';
import * as Picker from '../../src/primitives';

// `categories` and `skinTonePickerLocation` take the enum or its value.
// Vitest runs the render cases; `npm run check:contracts` checks the types.

const fromEnums: PickerProps = {
  categories: [
    Categories.SUGGESTED,
    { category: Categories.FLAGS, name: 'Banners' },
    { category: Categories.CUSTOM, name: 'Team', group: 'team' },
  ],
  skinTonePickerLocation: SkinTonePickerLocation.PREVIEW,
};
const fromStrings: PickerProps = {
  categories: [
    'suggested',
    { category: 'flags', name: 'Banners' },
    { category: 'custom', name: 'Team', group: 'team' },
  ],
  skinTonePickerLocation: 'PREVIEW',
};
const everyCategory: PickerProps['categories'] = [
  'suggested',
  'custom',
  'smileys_people',
  'animals_nature',
  'food_drink',
  'travel_places',
  'activities',
  'objects',
  'symbols',
  'flags',
];
const everyLocation: SkinTonePickerLocationValue[] = [
  'SEARCH',
  'PREVIEW',
  'NONE',
];
const root: Picker.RootProps = {
  children: null,
  categories: ['flags', { category: Categories.OBJECTS, name: 'Things' }],
};
const primitivesValues: [
  Picker.CategoriesValue,
  Picker.SkinTonePickerLocationValue,
] = [Picker.Categories.FLAGS, 'NONE'];
// Keys were plain strings already.
const icons: CategoryIcons = { flags: null, [Categories.OBJECTS]: null };

// @ts-expect-error -- not a category
const badCategory: CategoriesValue = 'people';
const badEntry: PickerProps = {
  // @ts-expect-error -- not a category
  categories: [{ category: 'people', name: 'People' }],
};
// @ts-expect-error -- the values are upper case
const badLocation: PickerProps = { skinTonePickerLocation: 'preview' };

// What callers read stays the enum.
type Same<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
const readTypes: [
  Same<CategoryConfig['category'], Categories>,
  Same<keyof EmojiData['categories'], Categories>,
  Same<Parameters<SkinToneChangeHandler>[0], SkinTones>,
  Same<ReturnType<typeof Picker.useSkinTone>[0], SkinTones>,
] = [true, true, true, true];

void [
  everyCategory,
  everyLocation,
  root,
  primitivesValues,
  icons,
  badCategory,
  badEntry,
  badLocation,
  readTypes,
];

afterEach(cleanup);

function rendered(props: PickerProps) {
  const { container } = render(
    <EmojiPicker
      {...props}
      customEmojis={[
        { id: 'party', names: ['party'], imgUrl: '/p.png', group: 'team' },
      ]}
    />,
  );
  const result = {
    tabs: screen
      .getAllByRole('tab')
      .map((tab) => tab.getAttribute('aria-label')),
    toneInPreview: !!container.querySelector(
      '[data-epr-part="preview"] [data-epr-part="skin-tone"]',
    ),
  };
  cleanup();
  return result;
}

describe('plain strings for categories and skinTonePickerLocation', () => {
  it('renders the same picker as the enum form', () => {
    const strings = rendered(fromStrings);
    expect(strings).toEqual(rendered(fromEnums));
    expect(strings.tabs).toEqual(['Frequently Used', 'Banners', 'Team']);
    expect(strings.toneInPreview).toBe(true);
  });
});
