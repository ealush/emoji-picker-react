import process from 'node:process';
// Locale dataset dual-format twins (package-check gate).
//
// Each locale ships its dataset once as JSON (dist/data/emojis-*.json,
// copied by copyData.ts) and once as an ES module, with a one-line
// CommonJS twin between them:
// - .mjs: the packed dataset with its decoder inlined, for importers (Node
//         ESM cannot import JSON portably across Node 18 and bundlers). It
//         is a third of the JSON's size and has no imports. `/cdn`
//         downloads the same file and reads its dataset line;
// - .js:  `exports.default = require("./emojis-*.json")`, for require()
//         consumers (Node, webpack, Jest and Metro load JSON natively;
//         `canonical.default ?? canonical` access resolves the dataset).
// The exports map points each condition at its twin. Declarations are
// twinned too (.d.mts alongside .d.ts): a shared CJS-flavored .d.ts binds
// ESM default-imports to the module namespace instead of the dataset, so
// each condition resolves its own declarations (bundled self-contained,
// like the main/primitives/data entries).
// Run: tsx ./scripts/buildDataTwins.ts (after build:data:dist emits the
// declarations and copies the JSON, before packing).
import {
  copyFileSync,
  existsSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { basename, join } from 'node:path';

import { buildSync } from 'esbuild';

import { bundleDeclarations } from './bundleDeclarations.js';
import { packDataset } from './packDataset';

const repoRoot = join(__dirname, '..');

function commonJsTwin(json: string): string {
  return [
    '"use strict";',
    '// The dataset is the sibling JSON file (scripts/buildDataTwins.ts).',
    'Object.defineProperty(exports, "__esModule", { value: true });',
    `exports.default = require("./${json}");`,
    '',
  ].join('\n');
}

/** The decoder as one expression, for modules without imports. */
function decoder(): string {
  const { text } = buildSync({
    entryPoints: [join(repoRoot, 'src', 'data', 'unpackDataset.ts')],
    bundle: true,
    write: false,
    minify: true,
    format: 'iife',
    globalName: 'decoder',
    target: 'es2020',
  }).outputFiles[0];
  return text.trim();
}

// The dataset is alone on its line as plain JSON: `/cdn` fetches this file and
// parses that line (src/cdn/cdnEmojiData.ts).
const esmTwin = (packed: string, unpack: string) =>
  `const packed =\n${packed}\n;${unpack}\nexport default /* @__PURE__ */ decoder.unpackDataset(packed);\n`;

// tsc also emits JavaScript for the dataset helpers it compiles alongside
// the locales (dist/data/emojis.js, groups.js, …, dist/types/*.js). No
// export reaches them: the entries bundle their own copies. They are ES
// modules in .js files of a CommonJS package, so they could not load
// anyway. Their declarations stay (the per-module declaration tree).
function pruneUnreachableJs(dataDir: string) {
  const typesDir = join(repoRoot, 'dist', 'types');
  const targets = [
    ...readdirSync(dataDir)
      .filter((file) => /\.js$/.test(file) && !file.startsWith('emojis-'))
      .map((file) => join(dataDir, file)),
    ...(existsSync(typesDir) ? readdirSync(typesDir) : [])
      .filter((file) => file.endsWith('.js'))
      .map((file) => join(typesDir, file)),
  ];
  // dist/data/index.js is the CommonJS data entry, written later by
  // build.ts; on a rebuild it is still present here and must stay.
  for (const path of targets) {
    if (basename(path) !== 'index.js') rmSync(path);
  }
}

async function main() {
  const dataDir = join(repoRoot, 'dist', 'data');
  const locales = readdirSync(dataDir).filter(
    (file) =>
      file.startsWith('emojis-') &&
      file.endsWith('.js') &&
      !file.endsWith('.mjs'),
  );
  if (locales.length === 0) {
    throw new Error(
      'no locale datasets found in dist/data; run build:data:dist first.',
    );
  }

  const unpack = decoder();
  for (const file of locales) {
    const esm = join(dataDir, file);
    const json = esm.replace(/\.js$/, '.json');
    if (!existsSync(json)) {
      throw new Error(`${basename(json)} missing; run build:data:dist first.`);
    }
    // Packing fails the build on a corrupt dataset or an inexact round trip.
    const packed = JSON.stringify(
      packDataset(JSON.parse(readFileSync(json, 'utf8'))),
    );
    writeFileSync(esm.replace(/\.js$/, '.mjs'), esmTwin(packed, unpack));
    writeFileSync(esm, commonJsTwin(basename(json)));
    // ESM-typed declarations twin: bundle the .d.ts self-contained
    // first (inlining the extensionless relative type import, which is
    // illegal in .d.mts), then mint the twin as a copy. The dts plugin
    // only accepts .d.ts inputs, hence this order; bundling also makes
    // the CJS-side declarations robust.
    const dts = esm.replace(/\.js$/, '.d.ts');
    const dmts = esm.replace(/\.js$/, '.d.mts');
    await bundleDeclarations(dts);
    copyFileSync(dts, dmts);
  }
  pruneUnreachableJs(dataDir);
  console.log(`locale twins complete: ${locales.length} datasets dualized`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
