import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it } from 'vitest';

import { ElementRefContextProvider } from '../../src/components/context/ElementRefContext';
import { PickerConfigProvider } from '../../src/components/context/PickerConfigContext';
import { PickerContextProvider } from '../../src/components/context/PickerContext';
import { PickerDataProvider } from '../../src/components/context/PickerDataContext';
import { useFilter } from '../../src/hooks/useFilter';
import { useVisibleSearchResultCount } from '../../src/hooks/useSearchResults';
import { vi } from 'vitest';
import { Categories, EmojiStyle } from '../../src/types/exposedTypes';
import { isNativeEmojiSupported } from '../../src/dataUtils/nativeEmojiSupport';
vi.mock('../../src/dataUtils/nativeEmojiSupport', () => ({
  isNativeEmojiSupported: vi.fn(() => true),
}));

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
  it('hides a two-tone handshake variation when hiddenEmojis targets the base handshake', async () => {
    render(
      <ElementRefContextProvider>
        <PickerConfigProvider
          emojiStyle={EmojiStyle.NATIVE}
          categories={[Categories.SMILEYS_PEOPLE, Categories.SUGGESTED]}
          hiddenEmojis={['1f91d']}
          suggestedEmojis={['1faf1-1f3fb-200d-1faf2-1f3fc']}
          emojiData={{
            categories: {},
            emojis: {
              [Categories.SMILEYS_PEOPLE]: [
                {
                  u: '1f91d',
                  n: ['handshake'],
                  a: '14',
                  v: ['1faf1-1f3fb-200d-1faf2-1f3fc'],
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
      target: { value: 'handshake' },
    });
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(screen.getByRole('status')).toHaveTextContent('0');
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

  it('does not hide a custom emoji whose id looks like an emoji code when native support is unsupported', async () => {
    const customEmojiId = '1f1fa-1f1f8';
    isNativeEmojiSupported.mockReturnValue(false);
    try {
      render(
        <ElementRefContextProvider>
          <PickerConfigProvider
            emojiStyle={EmojiStyle.NATIVE}
            categories={[Categories.CUSTOM]}
            customEmojis={[
              {
                id: customEmojiId,
                names: ['custom test'],
                imgUrl: 'https://example.com/custom.png',
              },
            ]}
            hiddenEmojis={[]}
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
        target: { value: 'custom test' },
      });
      await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
      expect(screen.getByRole('status')).toHaveTextContent('1');
    } finally {
      isNativeEmojiSupported.mockReturnValue(true);
    }
  });
});
