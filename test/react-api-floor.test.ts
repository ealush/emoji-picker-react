import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ALLOWED, floorViolations } from '../scripts/checkReactApiFloor';

// A Windows checkout may give the file CRLF line endings.
const source = readFileSync(
  join(__dirname, '../src', ALLOWED.file),
  'utf8',
).replace(/\r\n/g, '\n');

describe('the React floor exception', () => {
  it('allows the guarded read the file has today', () => {
    expect(source).toContain(ALLOWED.text);
    expect(floorViolations(ALLOWED.file, source)).toEqual([]);
  });

  it('allows the same read in a checkout with CRLF line endings', () => {
    const crlf = source.replace(/\n/g, '\r\n');
    expect(floorViolations(ALLOWED.file, crlf)).toEqual([]);
    expect(
      floorViolations(
        ALLOWED.file,
        `${crlf}\r\nuseExternalStore(subscribe, get);`,
      ),
    ).not.toEqual([]);
  });

  it.each([
    [
      'a named import',
      ALLOWED.file,
      `import { useSyncExternalStore } from 'react';\n${source}`,
    ],
    [
      'an unguarded call',
      ALLOWED.file,
      `${source}\nReact.useSyncExternalStore(subscribe, get);`,
    ],
    ['the same text in another file', 'hooks/useOther.ts', source],
    [
      'a read off the namespace itself, which webpack rejects on React 17',
      ALLOWED.file,
      source.replace('safeReact.useSync', 'React.useSync'),
    ],
    [
      'a second, unguarded call of the hook it read',
      ALLOWED.file,
      `${source}\nuseExternalStore(subscribe, get);`,
    ],
    [
      'the hook it read being exported',
      ALLOWED.file,
      `${source}\nexport { useExternalStore };`,
    ],
    [
      'a guarded read without its fallback',
      ALLOWED.file,
      source.replace('useState(TOP)', 'useState(0)'),
    ],
  ])('still rejects %s', (_, file, content) => {
    expect(floorViolations(file, content)).not.toEqual([]);
  });
});
