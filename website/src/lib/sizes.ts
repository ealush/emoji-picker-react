// First-visit download of each entry's default picker, kB min+brotli.
// emoji-picker-react 5.5.0 from npm, measured December 25, 2026.
// Emoji data: the bytes jsDelivr sends with Brotli, measured December 26, 2026.
// Source and method: docs/v5/COMPARISON.md#download-size. Update both.
// `total` is rounded once, from the unrounded parts.
export const SIZES: {
  name: string;
  js: number;
  data: number;
  total: number;
  note: string;
}[] = [
  {
    name: 'emoji-picker-react',
    js: 65.4,
    data: 0,
    total: 65.4,
    note: 'Data included, no request',
  },
  {
    name: 'emoji-picker-react/cdn',
    js: 39.1,
    data: 31.7,
    total: 70.8,
    note: 'Data from jsDelivr, cached',
  },
];
