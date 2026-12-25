import { act, fireEvent } from '@testing-library/react';

export const cell = (root: ParentNode, unified: string) =>
  root.querySelector<HTMLElement>(`[data-epr-unified="${unified}"]`);

/** Every image source in the tree. None may be empty. */
export const sources = (root: ParentNode) =>
  Array.from(root.querySelectorAll('img'), (img) => img.getAttribute('src'));

export async function search(root: HTMLElement, query: string) {
  const input = root.querySelector('input')!;
  fireEvent.change(input, { target: { value: query } });
  await act(() => new Promise((done) => setTimeout(done, 400)));
}

/** Unified ids of the cells a user can still see after a search. */
export const visible = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('[data-epr-unified]'))
    .filter((el) => !el.closest('.epr-hidden, [hidden]'))
    .map((el) => el.getAttribute('data-epr-unified'));
