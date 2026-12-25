import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const read = (file: string) =>
  readFileSync(resolve(__dirname, '..', file), 'utf8');

// Every place that tells people how to order the picker's layer among
// Tailwind's. The browser proof of the order itself loads PROVEN.
const PROVEN = 'stories/integrations/tailwind-preflight.css';
const FILES = [
  'README.md',
  'PROPS.md',
  'docs/v5/STYLING.md',
  'docs/v5/STYLING_RECIPES.md',
  'docs/v5/MIGRATION.md',
  'docs/v5/AGENT_GUIDE.md',
  'scripts/generateLlmsTxt.ts',
  'src/config/config.ts',
  'src/Stylesheet/stylesheet.tsx',
  'stories/integrations/README.md',
  'stories/integrations/tailwind.css',
  'llms.txt',
  'llms-full.txt',
];
const ORDER = /@layer [\w, ]*\butilities\b[\w, ]*;/g;

describe('documented Tailwind layer order', () => {
  const proven = read(PROVEN).match(ORDER)![0];

  it('puts the picker after the reset and before the utilities', () => {
    expect(proven).toBe('@layer theme, base, epr, components, utilities;');
  });

  it.each(FILES)('%s gives the proven order', (file) => {
    const given = read(file).match(ORDER) ?? [];
    expect(given.length).toBeGreaterThan(0);
    expect([...new Set(given)]).toEqual([proven]);
  });
});
