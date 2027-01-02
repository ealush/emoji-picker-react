// The registry textarea is controlled: its parent may replace, rewrite or
// refuse the text while suggestions are open. A suggestion may only replace
// the query that is really in the field.
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { EmojiTextarea } from '../registry/emoji-autocomplete';
import { EmojiComposer } from '../registry/emoji-composer';

function setup(
  accept: (next: string) => string | null = (next) => next,
  limit?: number,
) {
  let outside!: (value: string, limit?: number) => void;
  function Host() {
    const [value, setValue] = React.useState('');
    const [max, setMax] = React.useState(limit);
    outside = (next, nextLimit = max) => {
      setValue(next);
      setMax(nextLimit);
    };
    return (
      <EmojiTextarea
        aria-label="Message"
        value={value}
        limit={max}
        onValueChange={(next) => {
          const kept = accept(next);
          if (kept !== null) setValue(kept);
        }}
      />
    );
  }
  render(<Host />);
  const area = screen.getByRole('textbox') as HTMLTextAreaElement;
  area.focus();
  return {
    area,
    // Awaited, so that what follows the input event has run.
    type: (value: string, inputType = 'insertText') =>
      act(async () => {
        fireEvent.input(area, { target: { value }, inputType });
      }),
    set: (value: string, next?: number) => act(() => outside(value, next)),
    enter: () => fireEvent.keyDown(area, { key: 'Enter' }),
    options: () => screen.queryAllByRole('option'),
  };
}

describe('registry textarea, text changed under an open list', () => {
  it.each([
    ['a longer draft', 'Dear team, the release is on Friday'],
    ['a short one', 'ok'],
    ['nothing', ''],
  ])('replaced with %s: closes, and Enter writes nothing', async (_, draft) => {
    const { area, type, set, enter, options } = setup();
    await type('hi :heart');
    expect(options()).not.toHaveLength(0);
    set(draft);
    expect(options()).toHaveLength(0);
    enter();
    expect(area.value).toBe(draft);
  });

  it('emptied, then typed again: opens again', async () => {
    const { type, set, options } = setup();
    await type(':heart');
    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
    set('');
    await type(':heart');
    expect(options()).not.toHaveLength(0);
  });

  it('dismissed stays dismissed when the caret goes Home and back', async () => {
    const { area, type, options } = setup();
    const caret = (at: number) =>
      act(async () => {
        area.setSelectionRange(at, at);
        fireEvent.keyUp(area, { key: at ? 'End' : 'Home' });
      });
    await type(':he');
    fireEvent.keyDown(area, { key: 'Escape' });
    await caret(0);
    await caret(3);
    await type(':hea');
    expect(options()).toHaveLength(0);
    // A colon typed at Home is a new one, though it sits where the old did.
    await caret(0);
    await act(async () => {
      fireEvent.input(area, {
        target: { value: '::hea', selectionStart: 1, selectionEnd: 1 },
        inputType: 'insertText',
      });
    });
    await act(async () => {
      fireEvent.input(area, {
        target: { value: ':sm :hea', selectionStart: 3, selectionEnd: 3 },
        inputType: 'insertText',
      });
    });
    expect(options()).not.toHaveLength(0);
  });

  it('a refused letter: the list is for the query in the field', async () => {
    const { area, type, enter, options } = setup((next) =>
      next.length <= 8 ? next : null,
    );
    await type('hi :hear');
    const before = options().map((option) => option.textContent);
    await type('hi :heart');
    expect(area.value).toBe('hi :hear');
    expect(options().map((option) => option.textContent)).toEqual(before);
    enter();
    expect(area.value).toMatch(/^hi [^ :a-z]+$/u);
  });

  it('a parent that capitalizes: Enter replaces the whole query', async () => {
    const { area, type, enter, options } = setup((next) => next.toUpperCase());
    await type('hi :heart');
    expect(area.value).toBe('HI :HEART');
    expect(options()).not.toHaveLength(0);
    enter();
    expect(area.value).toMatch(/^HI [^ :A-Za-z]+$/u);
  });

  it('a parent that adds a prefix: nothing but the query goes', async () => {
    const { area, type, enter } = setup((next) => `> ${next}`);
    await type('hi :heart');
    enter();
    // The parent prefixes the insertion as it does every change.
    expect(area.value).toMatch(/^> > hi [^ :a-z]+$/u);
  });

  it.each(['Enter', 'click'])(
    '%s before the list caught up writes over nothing',
    async (how) => {
      const { area, type, enter, options } = setup((next) =>
        next.length <= 8 ? next : null,
      );
      await type('hi :hear');
      // No await: the refused letter is still in the list's query.
      fireEvent.input(area, {
        target: { value: 'hi :heart' },
        inputType: 'insertText',
      });
      if (how === 'Enter') enter();
      else fireEvent.click(options()[0]!);
      expect(area.value).toBe('hi :hear');
    },
  );

  it('undo back to another text: closes, and Enter writes nothing', async () => {
    const { area, type, enter, options } = setup();
    await type('hi :heart');
    await type('hi', 'historyUndo');
    expect(options()).toHaveLength(0);
    enter();
    expect(area.value).toBe('hi');
  });

  it('undo to a shorter query: no list for the longer one', async () => {
    const { area, type, enter, options } = setup();
    await type('hi :heart');
    await type('hi :he', 'historyUndo');
    expect(options()).toHaveLength(0);
    enter();
    expect(area.value).toBe('hi :he');
  });

  it('follows a new limit', async () => {
    const { type, set, options } = setup(undefined, 8);
    await type(':heart');
    expect(options()).toHaveLength(8);
    set(':heart', 3);
    expect(options()).toHaveLength(3);
  });
});

describe('registry textarea, your own emojis', () => {
  it('suggests them and inserts :id:, with the lists written inline', async () => {
    const picked = vi.fn();
    function Host() {
      const [value, setValue] = React.useState('');
      return (
        <EmojiTextarea
          aria-label="Message"
          value={value}
          onValueChange={setValue}
          onEmojiSelect={picked}
          customEmojis={[
            { id: 'ShipIt', names: ['shipit'], imgUrl: '/shipit.png' },
          ]}
          suggestedEmojis={[]}
        />
      );
    }
    render(<Host />);
    const area = screen.getByRole('textbox') as HTMLTextAreaElement;
    area.focus();
    await act(async () => {
      fireEvent.input(area, {
        target: { value: 'go :shipit' },
        inputType: 'insertText',
      });
    });
    expect(
      screen.getByRole('option').querySelector('img')!.getAttribute('src'),
    ).toBe('/shipit.png');
    fireEvent.keyDown(area, { key: 'Enter' });
    expect(area.value).toBe('go :ShipIt:');
    expect(picked).toHaveBeenCalledWith({
      emoji: 'shipit',
      unified: 'shipit',
      names: ['shipit'],
      isCustom: true,
      sourceId: 'ShipIt',
    });
  });
});

describe('registry composer, your own emojis', () => {
  it('inserts a picked one as :id:, your id as written', async () => {
    const customEmojis = [
      { id: 'ShipIt', names: ['shipit'], imgUrl: '/shipit.png' },
    ];
    render(<EmojiComposer onSend={vi.fn()} customEmojis={customEmojis} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add emoji' }));
    const custom = await waitFor(() => {
      const cell = document.querySelector('[data-epr-unified="shipit"]');
      expect(cell).not.toBeNull();
      return cell as HTMLElement;
    });
    fireEvent.click(custom);
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe(
      ':ShipIt:',
    );
  });
});
