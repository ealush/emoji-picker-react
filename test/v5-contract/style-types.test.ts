import { describe, expect, it } from 'vitest';

import { darkMode, stylesheet } from '../../src/Stylesheet/stylesheet';

// Compile-time gate (`npm run check:contracts`): a misspelled or mistyped
// style must not compile. If style objects lose their types, the unused
// `@ts-expect-error` comments fail the check.
describe('style objects are type-checked', () => {
  it('rejects unknown properties and values', () => {
    const wrong = () => {
      // @ts-expect-error misspelled property
      stylesheet.create({ a: { colr: 'red' } });
      // @ts-expect-error misspelled property under a pseudo selector
      stylesheet.create({ b: { ':hover': { bakground: 'red' } } });
      // @ts-expect-error not a CSS value
      stylesheet.create({ c: { opacity: true } });
      // @ts-expect-error misspelled property in a dark theme
      darkMode('d', { zIndx: 1 });
    };
    expect(wrong).toBeTypeOf('function');
  });
});
