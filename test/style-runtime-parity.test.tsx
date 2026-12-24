import { render, waitFor } from '@testing-library/react';
import { createSheet as referenceSheet, cx as referenceCx } from 'shipstyles';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { createSheet, cx, Styles } from '../src/Stylesheet/runtime';

// ShipStyles (a devDependency) is the reference for the in-repo runtime:
// same style objects in, same CSS, class names and conflict resolution out.

type Call = { sheet: string; styles: Styles };
const calls = vi.hoisted(() => [] as { sheet: string; styles: unknown }[]);

vi.mock('../src/Stylesheet/runtime', async (importOriginal) => {
  const runtime =
    await importOriginal<typeof import('../src/Stylesheet/runtime')>();
  return {
    ...runtime,
    createSheet: (name: string) => {
      const sheet = runtime.createSheet(name);
      return {
        ...sheet,
        create: (styles: Styles) => {
          calls.push({ sheet: name, styles });
          return sheet.create(styles);
        },
      };
    },
  };
});

const plain = (scoped: Record<string, Set<string>>) =>
  Object.fromEntries(
    Object.entries(scoped).map(([key, value]) => [key, [...value].sort()]),
  );

async function replay(recorded: Call[]) {
  // Unmocked, with an empty registry: the same state as the reference.
  const runtime = await vi.importActual<
    typeof import('../src/Stylesheet/runtime')
  >('../src/Stylesheet/runtime');
  const sheets = new Map<
    string,
    { ours: ReturnType<typeof createSheet>; theirs: any }
  >();
  const classes = new Set<string>();
  for (const { sheet, styles } of recorded) {
    if (!sheets.has(sheet)) {
      sheets.set(sheet, {
        ours: runtime.createSheet(sheet),
        theirs: referenceSheet(sheet, null),
      });
    }
    const pair = sheets.get(sheet)!;
    const ours = plain(pair.ours.create(styles));
    expect(ours).toEqual(plain(pair.theirs.create(styles)));
    Object.values(ours).forEach((list) =>
      list.forEach((name) => classes.add(name)),
    );
  }
  for (const { ours, theirs } of sheets.values()) {
    expect(ours.getStyle()).toBe(theirs.getStyle());
  }
  return { classes: [...classes], cx: runtime.cx };
}

// Deterministic pseudo-random order for the conflict comparison.
function shuffled(items: string[], seed: number) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    seed = (seed * 48271) % 2147483647;
    const j = seed % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function expectSameConflicts(classes: string[], ourCx: typeof cx) {
  for (let seed = 1; seed <= 300; seed++) {
    const tokens = shuffled(classes, seed).slice(0, 2 + (seed % 25));
    expect(ourCx(...tokens)).toBe(referenceCx(...tokens));
  }
}

describe('style runtime parity with ShipStyles', () => {
  it('matches on every style sheet the library creates', async () => {
    const { default: EmojiPicker, EmojiStyle } = await import('../src');
    const view = render(
      <>
        <EmojiPicker reactionsDefaultOpen />
        <EmojiPicker emojiStyle={EmojiStyle.APPLE} />
        <EmojiPicker emojiData={() => new Promise<never>(() => {})} />
        <EmojiPicker emojiData={() => Promise.reject(new Error('offline'))} />
      </>,
    );
    await waitFor(() =>
      expect(
        view.container.querySelector('[data-epr-part="load-error"]'),
      ).not.toBeNull(),
    );

    // Every `.create(` call site in src ran. Update the number with them.
    expect(calls.length).toBe(28);
    const { classes, cx: ourCx } = await replay(calls as Call[]);
    expect(classes.length).toBeGreaterThan(100);
    expectSameConflicts(classes, ourCx);
    // Four full pickers: slow when the whole suite loads the machine.
  }, 30_000);

  it('matches on the syntax the library does not use today', async () => {
    const { classes, cx: ourCx } = await replay([
      {
        sheet: 'parity',
        styles: {
          a: {
            '.': ['direct', 'other'],
            margin: '1px',
            padding: '1px 2px',
            inset: '1px 2px 3px',
            borderColor: 'red blue green black',
            borderWidth: 'calc(1px + 2px) 0 !important',
            borderStyle: 'var(--x)',
            borderRadius: '1px 2px',
            gap: '1px 2px',
            overflow: 'hidden',
            border: '1px solid red',
            borderTop: '1px solid red',
            background: 'red',
            font: '12px serif',
            flex: '1 1 auto',
            textDecoration: 'none',
            outline: 0,
            content: 'x',
            '--': { '--eprVar': '1', '--other': 2 },
            ':hover': { color: 'red' },
            '> span': { color: 'blue', '&.on': { color: 'green' } },
            '@media (min-width:1px)': { margin: '2px', ':focus': { top: 0 } },
            '@media print': {},
          },
          '.root': { b: { color: 'red', '@media print': { color: 'red' } } },
        },
      },
      { sheet: 'parity', styles: { c: { margin: '1px', color: 'red' } } },
      { sheet: 'second', styles: { c: { marginTop: '1px' } } },
    ]);
    expectSameConflicts(classes, ourCx);
    expect(ourCx(['x y', { z: true, w: false }, new Set(['x'])], null)).toBe(
      referenceCx(['x y', { z: true, w: false }, new Set(['x'])], null),
    );
  });

  // Every shorthand in the conflict table and every longhand it covers: a
  // missing or extra entry changes `cx` for some ordered pair.
  it('resolves every ordered pair of table properties alike', async () => {
    const sides = ['top', 'right', 'bottom', 'left'];
    const line = ['width', 'style', 'color'];
    const of = (prefix: string, names: string[]) =>
      names.map((name) => `${prefix}-${name}`);
    const logical = ['inline-start', 'inline-end', 'block-start', 'block-end'];
    const properties = [
      ...['margin', 'padding'].flatMap((box) => [
        box,
        ...of(box, [...sides, ...logical]),
      ]),
      'inset',
      ...sides,
      'border',
      ...of('border', [...line, ...sides, 'radius', 'image']),
      ...sides.flatMap((side) => of(`border-${side}`, line)),
      ...of('border-image', ['source', 'slice', 'width', 'outset', 'repeat']),
      ...['top-left', 'top-right', 'bottom-right', 'bottom-left'].map(
        (corner) => `border-${corner}-radius`,
      ),
      'gap',
      'row-gap',
      'column-gap',
      'overflow',
      'overflow-x',
      'overflow-y',
      'outline',
      ...of('outline', line),
      'background',
      ...of('background', [
        'color',
        'image',
        'position',
        'size',
        'repeat',
        'attachment',
        'origin',
        'clip',
      ]),
      'font',
      ...of('font', ['style', 'variant', 'weight', 'size', 'family']),
      'line-height',
      'flex',
      ...of('flex', ['grow', 'shrink', 'basis']),
      'text-decoration',
      ...of('text-decoration', ['line', 'style', 'color', 'thickness']),
    ];
    const { classes, cx: ourCx } = await replay(
      properties.map((property) => ({
        sheet: 'pairs',
        // var() keeps shorthands whole, so each stays its own class.
        styles: { a: { [property]: 'var(--x)' } },
      })),
    );
    expect(classes).toHaveLength(properties.length);
    const differences: string[] = [];
    for (const first of classes) {
      for (const second of classes) {
        if (ourCx(first, second) !== referenceCx(first, second)) {
          differences.push(`${first} ${second}`);
        }
      }
    }
    expect(differences).toEqual([]);
  });

  it('numbers colliding hashes alike', async () => {
    // "Aa" and "BB" hash the same, and so do the two declarations.
    const { classes } = await replay([
      { sheet: 'collide', styles: { a: { color: 'Aa' } } },
      { sheet: 'collide', styles: { b: { color: 'BB' } } },
    ]);
    expect(classes[1]).toBe(`${classes[0]}_1`);
  });
});
