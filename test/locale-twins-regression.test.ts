import { createRequire } from 'node:module';
// Loaded with `--import`: the `tsx` command would start a second Node process
// for every run of the script.
const tsxLoader = pathToFileURL(
  createRequire(import.meta.url).resolve('tsx'),
).href;
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, it } from 'vitest';

import { unpackDataset } from '../src/data/unpackDataset';

const dataset = (name: string) =>
  JSON.stringify(
    {
      categories: { people: { category: 'people', name: 'People' } },
      emojis: { people: [{ n: ['cat', name], u: '1f408', a: '1' }] },
    },
    null,
    2,
  );

it('derives both locale twins from the JSON dataset, idempotently', () => {
  const root = mkdtempSync(join(tmpdir(), 'epr-locale-twins-'));
  try {
    for (const dir of ['scripts', 'src/data', 'dist/data'])
      mkdirSync(join(root, dir), { recursive: true });
    for (const file of [
      'package.json',
      'buildDataTwins.ts',
      'bundleDeclarations.ts',
      'packDataset.ts',
    ])
      copyFileSync(join('scripts', file), join(root, 'scripts', file));
    copyFileSync(
      'src/data/unpackDataset.ts',
      join(root, 'src/data/unpackDataset.ts'),
    );
    symlinkSync(resolve('node_modules'), join(root, 'node_modules'), 'dir');
    const js = join(root, 'dist/data/emojis-en.js');
    const mjs = join(root, 'dist/data/emojis-en.mjs');
    const json = join(root, 'dist/data/emojis-en.json');
    // tsc output for the locale module; the twins replace it.
    writeFileSync(js, 'export default { marker: "compiled" };\n');
    writeFileSync(json, dataset('first'));
    writeFileSync(
      join(root, 'dist/data/emojis-en.d.ts'),
      'declare const data: { marker: string }; export default data;\n',
    );
    const run = () =>
      execFileSync(
        process.execPath,
        ['--import', tsxLoader, join(root, 'scripts/buildDataTwins.ts')],
        {
          stdio: 'pipe',
          env: {
            ...process.env,
            NODE_COMPILE_CACHE: join(root, 'compile-cache'),
          },
        },
      );
    const markers = () =>
      execFileSync(
        process.execPath,
        [
          '-e',
          'Promise.all([import(process.argv[1]), Promise.resolve(require(process.argv[2]))]).then(([esm,cjs]) => { require("node:assert").deepStrictEqual(esm.default, cjs.default); console.log(...[esm,cjs].map((twin) => twin.default.emojis.people[0].n[1])); })',
          mjs,
          js,
        ],
        { encoding: 'utf8' },
      ).trim();

    run();
    const first = {
      mjs: readFileSync(mjs, 'utf8'),
      js: readFileSync(js, 'utf8'),
    };
    // The ESM twin holds the packed dataset, alone on its second line, where
    // `/cdn` reads it; the CommonJS twin only requires its own JSON.
    expect(unpackDataset(JSON.parse(first.mjs.split('\n')[1]))).toEqual(
      JSON.parse(dataset('first')),
    );
    expect(first.mjs).not.toMatch(/\bimport\b|\brequire\b/);
    expect(first.js).toContain('require("./emojis-en.json")');
    expect(first.js).not.toContain('first');
    expect(markers()).toBe('first first');

    run();
    expect(readFileSync(mjs, 'utf8')).toBe(first.mjs);
    expect(readFileSync(js, 'utf8')).toBe(first.js);

    writeFileSync(json, dataset('second'));
    run();
    expect(markers()).toBe('second second');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
