import { expect, test } from '@playwright/test';

import { findEmojiQuery } from '../../../src/hooks/useEmojiAutocomplete';

const query = (text: string) => findEmojiQuery(text)?.query ?? null;

test('opens on a colon that starts a word', () => {
  expect(query(':heart')).toBe('heart');
  expect(query('ship it :par')).toBe('par');
  expect(query('(:smile')).toBe('smile');
  expect(query('שלום :לב')).toBe('לב');
  expect(query(':+1')).toBe('+1');
  expect(query(':100')).toBe('100');
});

test('a spaced query holds up to three words', () => {
  expect(query('a :heart red')).toBe('heart red');
  expect(query('a :heart ')).toBe('heart ');
  expect(query(':face with tears')).toBe('face with tears');
  expect(query(':face with tears of')).toBeNull();
  expect(query(':heart  ')).toBeNull();
  expect(query(':heart, then')).toBeNull();
  expect(query(':heart.')).toBeNull();
  expect(query(':heart\nnext')).toBeNull();
  expect(query(':heart: ')).toBeNull();
});

test('leaves ordinary text alone', () => {
  for (const text of [
    'me@example.com',
    'mailto:someone',
    'me@example.com:',
    'https://example',
    'see http://localhost:4250',
    'at 10:30',
    'ratio 3:2x',
    '\\:smile',
    'std::vector',
    'note: remember',
    ':)',
    ':-)',
    ':D',
    ':',
  ]) {
    expect(query(text), text).toBeNull();
  }
});
