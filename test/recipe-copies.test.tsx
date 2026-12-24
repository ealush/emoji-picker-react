// What the website tells people to copy: each design's picker must report a
// pick, and its files must not rely on a variable only the mock app defines.
import { fireEvent, render, waitFor } from '@testing-library/react';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as React from 'react';
import { describe, expect, test, vi } from 'vitest';

const recipes = path.join(__dirname, '../stories/recipes');
const designs = readdirSync(recipes).filter((dir) =>
  existsSync(path.join(recipes, dir, 'picker.tsx')),
);

describe('copied designs', () => {
  test('there are 25 of them', () => {
    expect(designs).toHaveLength(25);
  });

  test.each(designs)('%s reports a pick', async (dir) => {
    const { PickerExample } = await import(`../stories/recipes/${dir}/picker.tsx`);
    const onEmojiClick = vi.fn();
    const { container } = render(
      <PickerExample onEmojiClick={onEmojiClick} />,
    );
    const emoji = () =>
      container.querySelector<HTMLElement>('button[data-epr-unified]');
    await waitFor(() => expect(emoji()).not.toBeNull());
    fireEvent.click(emoji()!);
    expect(onEmojiClick).toHaveBeenCalledTimes(1);
    expect(onEmojiClick.mock.calls[0][0].emoji).toBeTruthy();
  });

  test.each(designs)('%s defines every variable it uses', (dir) => {
    const source = readdirSync(path.join(recipes, dir))
      .filter((file) => /^(picker|panel)\.(css|tsx)$/.test(file))
      .map((file) => readFileSync(path.join(recipes, dir, file), 'utf8'))
      .join('\n');
    const defined = new Set(source.match(/--[\w-]+(?=['"]?\s*:)/g));
    const used = Array.from(
      source.matchAll(/var\(\s*(--[\w-]+)/g),
      (match) => match[1],
    ).filter((name) => !name.startsWith('--epr-') && !defined.has(name));
    expect(used).toEqual([]);
  });
});
