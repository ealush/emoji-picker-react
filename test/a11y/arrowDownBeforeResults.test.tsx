import { act, fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import EmojiPicker from '../../src';
import * as Picker from '../../src/primitives';

vi.mock('../../src/hooks/preloadEmoji', () => ({
  preloadEmojiIfNeeded: () => undefined,
  preloadEmoji: () => undefined,
  preloadedEmojs: new Set(),
}));

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'Date'],
  });
});
afterEach(() => {
  vi.useRealTimers();
  window.localStorage.clear();
});

const data: Picker.EmojiData = {
  categories: {
    smileys_people: {
      category: Picker.Categories.SMILEYS_PEOPLE,
      name: 'Faces',
    },
    animals_nature: {
      category: Picker.Categories.ANIMALS_NATURE,
      name: 'Animals',
    },
  },
  emojis: {
    smileys_people: [{ u: '1f600', n: ['grinning face'], a: '1' }],
    animals_nature: [{ u: '1f431', n: ['cat face'], a: '1' }],
  },
};

function Controlled({ onClick }: { onClick: () => void }) {
  const [value, setValue] = React.useState('');
  return (
    <EmojiPicker
      emojiData={data}
      searchValue={value}
      onSearchChange={setValue}
      onEmojiClick={onClick}
    />
  );
}

const pickers = {
  'default picker': (onClick: () => void) => (
    <EmojiPicker emojiData={data} onEmojiClick={onClick} />
  ),
  primitives: (onClick: () => void) => (
    <Picker.Root emojiData={data} onEmojiClick={onClick}>
      <Picker.Search />
      <Picker.Viewport>
        <Picker.List />
      </Picker.Viewport>
    </Picker.Root>
  ),
  'controlled searchValue': (onClick: () => void) => (
    <Controlled onClick={onClick} />
  ),
};

// Twice: effects flush when act ends, and they schedule the focus frame.
async function settle() {
  await act(() => vi.advanceTimersByTimeAsync(1000));
  await act(() => vi.advanceTimersByTimeAsync(1000));
}

// "cat" is showing and "grin" is typed, its results not applied yet (the
// filter is debounced and no timer has run).
async function typeAhead(picker: (onClick: () => void) => React.ReactElement) {
  const onClick = vi.fn();
  render(picker(onClick));
  await settle();
  const input = document.querySelector<HTMLInputElement>(
    '[data-epr-part="search-input"]',
  )!;
  act(() => input.focus());
  fireEvent.change(input, { target: { value: 'cat' } });
  await settle();
  fireEvent.change(input, { target: { value: 'grin' } });
  return { input, onClick };
}

const press = (key: string) =>
  fireEvent.keyDown(document.activeElement!, { key });

describe.each(Object.entries(pickers))(
  'arrowing down before results land: %s',
  (_, picker) => {
    it('focuses the first result of the new query', async () => {
      const { onClick } = await typeAhead(picker);
      // A fast typist repeats the key; none of the presses may be lost.
      press('ArrowDown');
      press('ArrowDown');
      await settle();
      expect(document.activeElement).toBe(
        screen.getByRole('gridcell', { name: 'grinning face' }),
      );
      expect(onClick).not.toHaveBeenCalled();
    });

    it('selects the new first result exactly once when Enter follows', async () => {
      const { onClick } = await typeAhead(picker);
      press('ArrowDown');
      press('Enter');
      await settle();
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(onClick.mock.calls[0][0].unified).toBe('1f600');
    });

    it('drops the pending focus when typing continues', async () => {
      const { input, onClick } = await typeAhead(picker);
      press('ArrowDown');
      fireEvent.change(input, { target: { value: 'grinn' } });
      await settle();
      expect(document.activeElement).toBe(input);
      expect(onClick).not.toHaveBeenCalled();
    });

    it('focuses nothing later after Escape', async () => {
      const { input } = await typeAhead(picker);
      press('ArrowDown');
      press('Escape');
      await settle();
      expect(document.activeElement).toBe(input);
    });

    it('focuses nothing later after blur', async () => {
      const { input } = await typeAhead(picker);
      press('ArrowDown');
      act(() => input.blur());
      await settle();
      expect(document.activeElement).toBe(document.body);
    });

    it('stays in search when nothing matches', async () => {
      const { input, onClick } = await typeAhead(picker);
      fireEvent.change(input, { target: { value: 'zzzz' } });
      press('ArrowDown');
      press('Enter');
      await settle();
      expect(document.activeElement).toBe(input);
      expect(onClick).not.toHaveBeenCalled();
    });
  },
);

it('focuses nothing after the picker closes', async () => {
  const error = vi.spyOn(console, 'error');
  const onClick = vi.fn();
  const view = render(pickers['default picker'](onClick));
  await settle();
  const input = screen.getByRole('textbox');
  act(() => input.focus());
  fireEvent.change(input, { target: { value: 'grin' } });
  press('ArrowDown');
  view.unmount();
  await settle();
  expect(document.activeElement).toBe(document.body);
  expect(error).not.toHaveBeenCalled();
});

it('keeps focus in search with keepSearchFocus', async () => {
  const { input, onClick } = await typeAhead((onEmojiClick) => (
    <EmojiPicker emojiData={data} onEmojiClick={onEmojiClick} keepSearchFocus />
  ));
  press('ArrowDown');
  await settle();
  expect(document.activeElement).toBe(input);
  expect(onClick).not.toHaveBeenCalled();
});

it('never drops focus while the dataset is still loading', async () => {
  let load: (value: Picker.EmojiData) => void;
  const loader = () =>
    new Promise<Picker.EmojiData>((resolve) => {
      load = resolve;
    });
  render(
    <Picker.Root emojiData={loader}>
      <Picker.Search />
      <Picker.Viewport>
        <Picker.List />
      </Picker.Viewport>
    </Picker.Root>,
  );
  await settle();
  const input = screen.getByRole('textbox');
  act(() => input.focus());
  fireEvent.change(input, { target: { value: 'grin' } });
  press('ArrowDown');
  await settle();
  await act(async () => load!(data));
  await settle();
  expect(document.activeElement).toBe(input);
});

// The held focus lands a frame after the results do. What the user does in
// that frame wins.
describe.each(['ArrowDown', 'Enter'])('in the frame after a held %s', (key) => {
  // The results are in; the focus frame has not run.
  async function landResults() {
    const view = await typeAhead(pickers['default picker']);
    press(key);
    const result = () =>
      screen.queryByRole('gridcell', { name: 'grinning face' });
    for (let step = 0; step < 100 && !result(); step += 1) {
      await act(() => vi.advanceTimersByTimeAsync(10));
    }
    expect(result()).toBeTruthy();
    expect(document.activeElement).toBe(view.input);
    return view;
  }

  it('leaves focus where the user moved it', async () => {
    await landResults();
    const other = document.body.appendChild(document.createElement('input'));
    act(() => other.focus());
    await settle();
    expect(document.activeElement).toBe(other);
    other.remove();
  });

  it('keeps focus in search when typing went on', async () => {
    const { input } = await landResults();
    fireEvent.change(input, { target: { value: 'cat' } });
    await settle();
    expect(document.activeElement).toBe(input);
  });
});

// The same wait for the other arrows that lead into the grid, which depends on
// where the host put it.
describe.each([
  ['ArrowUp', ['grid', 'search']],
  ['ArrowRight', ['search', 'grid']],
])('%s into the grid before results land', (key, order) => {
  const parts: Record<string, React.ReactNode> = {
    search: <Picker.Search key="search" />,
    grid: (
      <Picker.Viewport key="grid">
        <Picker.List />
      </Picker.Viewport>
    ),
  };

  it('focuses the first result of the new query', async () => {
    const { onClick } = await typeAhead((onEmojiClick) => (
      <Picker.Root emojiData={data} onEmojiClick={onEmojiClick}>
        {order.map((part) => parts[part])}
      </Picker.Root>
    ));
    press(key);
    await settle();
    expect(document.activeElement).toBe(
      screen.getByRole('gridcell', { name: 'grinning face' }),
    );
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('ArrowDown before the results, by what lies below the input', () => {
  const type = async (picker: React.ReactElement, ...queries: string[]) => {
    render(picker);
    await settle();
    const input = screen.getByRole('textbox');
    act(() => input.focus());
    for (const [index, value] of queries.entries()) {
      if (index) await settle();
      fireEvent.change(input, { target: { value } });
    }
    return input;
  };
  const gridAboveSearch = (
    <Picker.Root emojiData={data}>
      <Picker.Viewport>
        <Picker.List />
      </Picker.Viewport>
      <Picker.Search />
      <Picker.CategoryNav />
    </Picker.Root>
  );

  it.each([[['grin']], [['cat', 'grin']]])(
    'goes to the category tabs at once when they are below it: %j',
    async (queries) => {
      await type(gridAboveSearch, ...queries);
      press('ArrowDown');
      // The frame that focus takes, well inside the search debounce.
      await act(() => vi.advanceTimersByTimeAsync(40));
      expect(document.activeElement).toHaveAttribute('role', 'tab');
      const tab = document.activeElement;
      await settle();
      expect(document.activeElement).toBe(tab);
    },
  );

  it('waits for the results of a first search, past the tabs between', async () => {
    const input = await type(<EmojiPicker emojiData={data} />, 'grin');
    press('ArrowDown');
    await act(() => vi.advanceTimersByTimeAsync(40));
    expect(document.activeElement).toBe(input);
    await settle();
    expect(document.activeElement).toBe(
      screen.getByRole('gridcell', { name: 'grinning face' }),
    );
  });
});
