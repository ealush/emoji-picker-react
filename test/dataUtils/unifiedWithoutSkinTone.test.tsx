import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import { ElementRefContextProvider } from '../../src/components/context/ElementRefContext';
import { PickerConfigProvider } from '../../src/components/context/PickerConfigContext';
import { PickerContextProvider } from '../../src/components/context/PickerContext';
import { PickerDataProvider } from '../../src/components/context/PickerDataContext';
import { unifiedWithoutSkinTone } from '../../src/dataUtils/emojiSelectors';
import { useFilter } from '../../src/hooks/useFilter';
import { useVisibleSearchResultCount } from '../../src/hooks/useSearchResults';
import { Categories, EmojiStyle } from '../../src/types/exposedTypes';

const PEOPLE_HOLDING_HANDS = '1f9d1-200d-1f91d-200d-1f9d1';
const PEOPLE_HOLDING_HANDS_MIXED = '1f9d1-1f3fb-200d-1f91d-200d-1f9d1-1f3ff';

function SearchCountProbe() {
  const { onChange } = useFilter();
  const count = useVisibleSearchResultCount();
  return (
    <>
      <input
        aria-label="query"
        onChange={(event) => onChange(event.target.value)}
      />
      <output role="status">{count === null ? '' : String(count)}</output>
    </>
  );
}

describe('unifiedWithoutSkinTone', () => {
  it('strips all skin-tone modifiers from single- and multi-person emojis', () => {
    expect(unifiedWithoutSkinTone('1f44d-1f3fb')).toBe('1f44d');
    expect(unifiedWithoutSkinTone('1f44d')).toBe('1f44d');
    expect(unifiedWithoutSkinTone('1f468-1f3fb-200d-1f4bb')).toBe(
      '1f468-200d-1f4bb',
    );
    expect(unifiedWithoutSkinTone(PEOPLE_HOLDING_HANDS_MIXED)).toBe(
      PEOPLE_HOLDING_HANDS,
    );
    expect(unifiedWithoutSkinTone('1faf1-1f3fb-200d-1faf2-1f3fc')).toBe(
      '1faf1-200d-1faf2',
    );
    expect(
      unifiedWithoutSkinTone('1f469-1f3fc-200d-2764-fe0f-200d-1f48b-200d-1f468-1f3fe'),
    ).toBe('1f469-200d-2764-fe0f-200d-1f48b-200d-1f468');
    expect(unifiedWithoutSkinTone('1f44d-1f3fb-1f3fc')).toBe('1f44d');
  });

  it('handles uppercase modifiers without altering unrelated segments', () => {
    expect(unifiedWithoutSkinTone('1f44d-1F3FB')).toBe('1f44d');
    expect(unifiedWithoutSkinTone('1f9d1-1F3FB-200d-1f91d-200d-1f9d1-1F3FF')).toBe(
      PEOPLE_HOLDING_HANDS,
    );
    expect(unifiedWithoutSkinTone('1f3fb')).toBe('1f3fb');
    expect(unifiedWithoutSkinTone('1f3fb-200d-1f44d')).toBe('1f3fb-200d-1f44d');
    expect(unifiedWithoutSkinTone('my-neutral-emoji')).toBe('my-neutral-emoji');
    expect(unifiedWithoutSkinTone('my-constructor-emoji')).toBe(
      'my-constructor-emoji',
    );
    expect(unifiedWithoutSkinTone('my-toString-emoji')).toBe('my-toString-emoji');
    expect(unifiedWithoutSkinTone('my-1f3fbx-emoji')).toBe('my-1f3fbx-emoji');
  });

  it('deduplicates a suggested multi-tone variation in visible search count', async () => {
    render(
      <ElementRefContextProvider>
        <PickerConfigProvider
          emojiStyle={EmojiStyle.NATIVE}
          categories={[Categories.SUGGESTED, Categories.SMILEYS_PEOPLE]}
          suggestedEmojis={[PEOPLE_HOLDING_HANDS_MIXED]}
          emojiData={{
            categories: {},
            emojis: {
              [Categories.SMILEYS_PEOPLE]: [
                {
                  u: PEOPLE_HOLDING_HANDS,
                  n: ['people holding hands'],
                  a: '12',
                  v: [PEOPLE_HOLDING_HANDS_MIXED],
                },
              ],
            },
          }}
        >
          <PickerDataProvider>
            <PickerContextProvider>
              <SearchCountProbe />
            </PickerContextProvider>
          </PickerDataProvider>
        </PickerConfigProvider>
      </ElementRefContextProvider>,
    );
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'holding' },
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(screen.getByRole('status')).toHaveTextContent('1');
  });

  it('respects hiddenEmojis for a suggested multi-tone variation', async () => {
    render(
      <ElementRefContextProvider>
        <PickerConfigProvider
          emojiStyle={EmojiStyle.NATIVE}
          categories={[Categories.SUGGESTED, Categories.SMILEYS_PEOPLE]}
          suggestedEmojis={[PEOPLE_HOLDING_HANDS_MIXED]}
          hiddenEmojis={[PEOPLE_HOLDING_HANDS]}
          emojiData={{
            categories: {},
            emojis: {
              [Categories.SMILEYS_PEOPLE]: [
                {
                  u: PEOPLE_HOLDING_HANDS,
                  n: ['people holding hands'],
                  a: '12',
                  v: [PEOPLE_HOLDING_HANDS_MIXED],
                },
              ],
            },
          }}
        >
          <PickerDataProvider>
            <PickerContextProvider>
              <SearchCountProbe />
            </PickerContextProvider>
          </PickerDataProvider>
        </PickerConfigProvider>
      </ElementRefContextProvider>,
    );
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'holding' },
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(screen.getByRole('status')).toHaveTextContent('0');
  });

  it('hides a custom emoji only by its exact id, not a skin-tone-stripped prefix', async () => {
    render(
      <ElementRefContextProvider>
        <PickerConfigProvider
          emojiStyle={EmojiStyle.NATIVE}
          categories={[Categories.CUSTOM]}
          customEmojis={[
            {
              id: 'party-team-1f3fb',
              names: ['party team'],
              imgUrl: 'https://example.com/a.png',
            },
          ]}
          hiddenEmojis={['party-team-1f3fb']}
        >
          <PickerDataProvider>
            <PickerContextProvider>
              <SearchCountProbe />
            </PickerContextProvider>
          </PickerDataProvider>
        </PickerConfigProvider>
      </ElementRefContextProvider>,
    );
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'party' },
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(screen.getByRole('status')).toHaveTextContent('0');
  });

  it('does not hide a custom emoji when hiddenEmojis contains only its skin-tone-stripped prefix', async () => {
    render(
      <ElementRefContextProvider>
        <PickerConfigProvider
          emojiStyle={EmojiStyle.NATIVE}
          categories={[Categories.CUSTOM]}
          customEmojis={[
            {
              id: 'party-team-1f3fb',
              names: ['party team'],
              imgUrl: 'https://example.com/a.png',
            },
          ]}
          hiddenEmojis={['party-team']}
        >
          <PickerDataProvider>
            <PickerContextProvider>
              <SearchCountProbe />
            </PickerContextProvider>
          </PickerDataProvider>
        </PickerConfigProvider>
      </ElementRefContextProvider>,
    );
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'party' },
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(screen.getByRole('status')).toHaveTextContent('1');
  });

  it('counts distinct custom IDs that differ only by a skin-tone-like suffix as separate results', async () => {
    render(
      <ElementRefContextProvider>
        <PickerConfigProvider
          emojiStyle={EmojiStyle.NATIVE}
          categories={[Categories.CUSTOM]}
          customEmojis={[
            {
              id: 'party-team',
              names: ['party team'],
              imgUrl: 'https://example.com/a.png',
            },
            {
              id: 'party-team-1f3fb',
              names: ['party team alt'],
              imgUrl: 'https://example.com/b.png',
            },
          ]}
        >
          <PickerDataProvider>
            <PickerContextProvider>
              <SearchCountProbe />
            </PickerContextProvider>
          </PickerDataProvider>
        </PickerConfigProvider>
      </ElementRefContextProvider>,
    );
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'party' },
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(screen.getByRole('status')).toHaveTextContent('2');
  });
});
