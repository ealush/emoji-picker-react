// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { assertStylingFree } from '../scripts/package-check/stylingFree';

const data = readFileSync(join(__dirname, '..', 'src', 'data.ts'), 'utf8');

// The guard has to be able to fail: the same entry with a leak in it.
describe('data entry styling guard', () => {
  it('passes on src/data.ts', () => {
    expect(() => assertStylingFree(data)).not.toThrow();
  });

  it.each([
    ['cx', "import { cx } from './Stylesheet/runtime';\nexport const x = cx;"],
    [
      'the style sheet',
      "import { stylesheet } from './Stylesheet/stylesheet';\nexport const x = stylesheet;",
    ],
    ['ShipStyles', "import { cx } from 'shipstyles';\nexport const x = cx;"],
    ['React', "import * as React from 'react';\nexport const x = React;"],
  ])('fails when %s is bundled in', (_, leak) => {
    expect(() => assertStylingFree(`${data}\n${leak}`)).toThrow(
      'bundles styling code',
    );
  });
});
