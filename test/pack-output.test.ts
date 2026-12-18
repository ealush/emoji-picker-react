import { describe, expect, it } from 'vitest';

import { packEntry, packFilename } from '../scripts/packOutput';

const entry = {
  id: 'emoji-picker-react@5.2.1',
  name: 'emoji-picker-react',
  version: '5.2.1',
  size: 4979276,
  unpackedSize: 24613057,
  integrity:
    'sha512-tWZ/TwSUlYPY03Z+G7TJpUy5WIETIhVRA7YG6afq3XLfOewOQqQxOb5XaMB7t/ABXyOLwFPIeTevgdSu0qKEaA==',
  filename: 'emoji-picker-react-5.2.1.tgz',
  files: [],
  entryCount: 340,
  bundled: [],
};

describe('npm pack --json output', () => {
  it('reads the array npm 11 and earlier print', () => {
    expect(packEntry([entry])).toBe(entry);
    expect(packFilename([entry])).toBe('emoji-picker-react-5.2.1.tgz');
  });

  it('reads the object keyed by package name npm 12 prints', () => {
    expect(packEntry({ 'emoji-picker-react': entry })).toBe(entry);
    expect(packFilename({ 'emoji-picker-react': entry })).toBe(
      'emoji-picker-react-5.2.1.tgz',
    );
  });

  it('picks this package out of several entries', () => {
    const other = { ...entry, name: 'other', filename: 'other-1.0.0.tgz' };
    expect(packFilename([other, entry])).toBe('emoji-picker-react-5.2.1.tgz');
    expect(packFilename({ other, 'emoji-picker-react': entry })).toBe(
      'emoji-picker-react-5.2.1.tgz',
    );
  });

  it('returns undefined for output it does not recognize', () => {
    expect(packEntry(null)).toBeUndefined();
    expect(packEntry('emoji-picker-react-5.2.1.tgz')).toBeUndefined();
    expect(packEntry([])).toBeUndefined();
    expect(packFilename({ other: entry })).toBeUndefined();
    expect(packFilename([{ name: 'emoji-picker-react' }])).toBeUndefined();
  });
});
