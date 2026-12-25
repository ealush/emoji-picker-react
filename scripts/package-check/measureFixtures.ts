import process from 'node:process';
// What a consumer bundle really ships, per integration level.
//
// Bundles five production fixtures against the built ESM entries (React
// external, minified, code split) and sums the Brotli size of EVERY emitted
// chunk, deferred ones included: size-limit and check:package each cap one
// view, this prints the whole cost of each level side by side. The dataset
// chunk is listed apart from the code.
//
// Run after `npm run build`:
//   npx tsx scripts/package-check/measureFixtures.ts [--modules] [--json]
// `--modules` ranks source modules per fixture (minified bytes, bundled
// from src so that each module is attributable).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

import { buildSync, transformSync } from 'esbuild';

const repoRoot = join(__dirname, '..', '..');

const PRIMITIVES = './dist/esm/primitives/index.mjs';

function composition(parts: string[], tree: string): string {
  return `import * as React from 'react';
import { ${parts.join(', ')} } from '${PRIMITIVES}';
export const Picker = (props) => ${tree};`;
}

const FIXTURES: Record<string, string> = {
  grid: composition(
    ['Root', 'Viewport', 'List'],
    '<Root {...props}><Viewport><List /></Viewport></Root>',
  ),
  'grid+search': composition(
    ['Root', 'SearchInput', 'Viewport', 'List'],
    '<Root {...props}><SearchInput /><Viewport><List /></Viewport></Root>',
  ),
  'full-unstyled': composition(
    [
      'Root',
      'Reactions',
      'Panel',
      'Search',
      'SkinTone',
      'CategoryNav',
      'Viewport',
      'List',
      'Empty',
      'Loading',
      'LoadError',
      'Preview',
    ],
    `<Root {...props}><Reactions /><Panel><Search /><SkinTone /><CategoryNav />
<Viewport><List /><Empty /><Loading /><LoadError /></Viewport><Preview /></Panel></Root>`,
  ),
  cdn: `export { default } from './dist/esm/cdn.mjs';`,
  bundled: `export { default } from './dist/esm/index.mjs';`,
};

const brotli = (text: string) =>
  brotliCompressSync(text, {
    params: { [constants.BROTLI_PARAM_QUALITY]: 11 },
  }).length;

// The bundled dataset is its own module in the published ESM build. It is
// kept out of the code bundle and measured on its own, minified.
const chunkDir = join(repoRoot, 'dist', 'esm', 'chunks');
const datasetChunk = readdirSync(chunkDir).find((name) =>
  readFileSync(join(chunkDir, name), 'utf8').includes('// src/data/emojis.ts'),
)!;

const datasetBytes = () =>
  brotli(
    transformSync(readFileSync(join(chunkDir, datasetChunk), 'utf8'), {
      minify: true,
      format: 'esm',
    }).code,
  );

function bundle(contents: string, externalDataset = true) {
  return buildSync({
    stdin: { contents, resolveDir: repoRoot, loader: 'jsx' },
    bundle: true,
    splitting: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2020',
    jsx: 'automatic',
    minify: true,
    external: [
      'react',
      'react-dom',
      'react/jsx-runtime',
      ...(externalDataset ? [`*/${datasetChunk}`] : []),
    ],
    define: {
      'process.env.NODE_ENV': '"production"',
      __EPR_VERSION__: '"0.0.0"',
    },
    outdir: join(repoRoot, 'dist', '.measure'),
    write: false,
    metafile: true,
    absWorkingDir: repoRoot,
    logLevel: 'error',
  });
}

function measure(contents: string) {
  const result = bundle(contents);
  const totals = { code: 0, initial: 0, codeGzip: 0, data: 0, chunks: 0 };
  const outputs = result.metafile.outputs;
  const byPath = new Map(
    result.outputFiles.map((file) => [file.path, file.text]),
  );
  const initial = new Set<string>();
  const visit = (name: string) => {
    if (initial.has(name)) return;
    initial.add(name);
    for (const imported of outputs[name].imports) {
      if (imported.kind === 'import-statement' && !imported.external) {
        visit(imported.path);
      }
    }
  };
  visit(
    Object.keys(outputs).find((name) => outputs[name].entryPoint === '<stdin>')!,
  );
  let usesDataset = false;
  for (const [name, output] of Object.entries(outputs)) {
    const text = byPath.get(join(repoRoot, name))!;
    const size = brotli(text);
    totals.code += size;
    totals.codeGzip += gzipSync(text).length;
    totals.chunks += 1;
    if (initial.has(name)) totals.initial += size;
    usesDataset ||= output.imports.some((i) => i.path.includes(datasetChunk));
  }
  if (usesDataset) totals.data = datasetBytes();
  return totals;
}

function rankModules(contents: string) {
  const fromSource = contents
    .replace(PRIMITIVES, './src/primitives/index')
    .replace('./dist/esm/cdn.mjs', './src/cdn')
    .replace('./dist/esm/index.mjs', './src/index');
  const sizes = new Map<string, number>();
  for (const output of Object.values(bundle(fromSource, false).metafile.outputs)) {
    for (const [input, { bytesInOutput }] of Object.entries(output.inputs)) {
      sizes.set(input, (sizes.get(input) ?? 0) + bytesInOutput);
    }
  }
  return [...sizes].sort((a, b) => b[1] - a[1]);
}

const report = Object.fromEntries(
  Object.entries(FIXTURES).map(([name, source]) => [name, measure(source)]),
);
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report));
} else {
  console.log(
    'fixture | code br | initial code br | code gz | data br | total br | chunks',
  );
  for (const [name, t] of Object.entries(report)) {
    console.log(
      `${name} | ${t.code} | ${t.initial} | ${t.codeGzip} | ${t.data} | ${t.code + t.data} | ${t.chunks}`,
    );
  }
}
if (process.argv.includes('--modules')) {
  for (const [name, source] of Object.entries(FIXTURES)) {
    console.log(`\n## ${name} (minified bytes per module)`);
    for (const [input, bytes] of rankModules(source).slice(0, 30)) {
      console.log(`${String(bytes).padStart(6)}  ${input}`);
    }
  }
}
