// First-visit download of each library's default picker, kB min+brotli.
// Source and method: docs/v5/COMPARISON.md#download-size. Update both.
// Smallest total first. `total` is rounded once, from the unrounded parts.
export const SIZES: {
  name: string;
  js: number;
  data: number;
  total: number;
  note: string;
  own?: boolean;
}[] = [
  {
    name: 'emoji-picker-element',
    js: 12.5,
    data: 55.1,
    total: 67.5,
    note: 'Web component',
  },
  {
    name: 'emoji-picker-react',
    js: 67.6,
    data: 0,
    total: 67.6,
    note: 'Data included, no request',
    own: true,
  },
  {
    name: 'Frimousse',
    js: 8.3,
    data: 68.0,
    total: 76.4,
    note: 'Unstyled: your CSS is extra',
  },
  {
    name: 'Emoji Mart',
    js: 24.1,
    data: 57.5,
    total: 81.6,
    note: 'With its React wrapper',
  },
];
