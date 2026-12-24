// First-visit download of each entry's default picker, kB min+brotli.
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
    js: 67.6,
    data: 0,
    total: 67.6,
    note: 'Data included, no request',
  },
  {
    name: 'emoji-picker-react/cdn',
    js: 41.1,
    data: 27.9,
    total: 69.0,
    note: 'Data from jsDelivr, cached',
  },
];
