import { gzipSync } from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
// Packed package checks.
//
// Validates the REAL packed output (run after `npm run build`):
// - main / primitives / data / locale subpaths resolve (CJS + ESM) with
//   declarations present;
// - importing primitives does not drag in the default appearance wrapper
//   (bundle marker scan);
// - the CDN entry contains no dataset and fetches its own version's JSON;
// - the data entry does not import React or ShipStyles (load test with
//   framework resolution blocked + static scan);
// - deprecated v4 `dist/data/emojis-*` deep paths keep working;
// - the raw `src/data/*.json` datasets real consumers import stay reachable;
// - publint and @arethetypeswrong pass on the tarball.
//
// Run: npm run check:package
// Requires network access for the scratch install and for publint/attw
// when they are not already installed.
import { compileFixture } from '../compileFixture.js';

import { checkCapabilities } from './capabilities.js';
import type { SpawnSyncOptions } from 'node:child_process';
import { spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdtempSync,
  openSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as ts from 'typescript';

const repoRoot = join(__dirname, '..', '..');

function sh(command: string, args: string[], options: SpawnSyncOptions = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.status !== 0) {
    throw new Error(`command failed: ${command} ${args.join(' ')}`);
  }
}

const REQUIRED = [
  'dist/index.js',
  'dist/index.d.ts',
  'dist/index.d.mts',
  'dist/esm/index.mjs',
  'dist/esm/primitives/index.mjs',
  'dist/esm/data.mjs',
  'dist/primitives/index.js',
  'dist/primitives/index.d.ts',
  'dist/data/index.js',
  'dist/data.d.ts',
  'dist/data/emojis-es.js',
  'dist/data/emojis-es.mjs',
  'dist/data/emojis-es.d.ts',
  'dist/data/emojis-es.d.mts',
  'dist/esm/cdn.mjs',
  'dist/cdn/index.js',
  'dist/cdn.d.ts',
  'dist/cdn.d.mts',
  'dist/data/emojis-en.json',
  'dist/availability.js',
  'dist/availability.d.ts',
  'dist/availability.d.mts',
  'dist/esm/availability.mjs',
  'dist/nativeOnly.js',
  'dist/nativeOnly.d.ts',
  'dist/nativeOnly.d.mts',
  'dist/esm/nativeOnly.mjs',
];

function main() {
  const missing = REQUIRED.map((file) => join(repoRoot, file)).filter(
    (path) => !existsSync(path),
  );
  if (missing.length > 0) {
    throw new Error(
      'package check requires built artifacts; run `npm run build` first. ' +
        `Missing: ${missing.join(', ')}`,
    );
  }

  const scratch = mkdtempSync(join(tmpdir(), 'epr-package-check-'));
  console.log(`package check scratch dir: ${scratch}`);

  // Pack the real package (respects files[] + exports map).
  sh(
    'npm',
    ['pack', '--pack-destination', scratch, '--ignore-scripts', '--quiet'],
    { cwd: repoRoot },
  );
  const tarball = readdirSync(scratch)
    .map((entry) => join(scratch, entry))
    .find((entry) => entry.endsWith('.tgz'));
  if (!tarball) {
    throw new Error('npm pack produced no tarball');
  }

  writeFileSync(
    join(scratch, 'package.json'),
    JSON.stringify({ name: 'epr-package-check', private: true }),
  );
  sh(
    'npm',
    [
      'install',
      '--no-audit',
      '--no-fund',
      '--no-save',
      tarball,
      'react@19',
      'react-dom@19',
      'jsdom@24',
    ],
    { cwd: scratch },
  );

  checkEsmHasNoWrappers(scratch);
  checkEsmImportsOnlyReact(scratch);
  checkEsmImportsReactOnce(scratch);
  checkRequiredLocalesStaySplit(scratch);
  const bundleDir = checkPrimitivesInitialBudget(scratch);
  const mainBundleDir = bundleDefaultConsumer(scratch);
  compileFixture(
    join(__dirname, 'primitives-bundle-check.mts'),
    join(scratch, 'primitives-bundle-check.mjs'),
    'esm',
  );
  sh(
    'node',
    [
      join(scratch, 'primitives-bundle-check.mjs'),
      join(bundleDir, 'entry.mjs'),
    ],
    { cwd: scratch },
  );
  sh(
    'node',
    [
      join(scratch, 'primitives-bundle-check.mjs'),
      join(mainBundleDir, 'entry.mjs'),
      'default',
    ],
    { cwd: scratch },
  );

  for (const file of ['consumer-check.cjs', 'consumer-check.mjs']) {
    compileFixture(
      join(__dirname, file.replace('.cjs', '.cts').replace('.mjs', '.mts')),
      join(scratch, file),
      file.endsWith('.cjs') ? 'cjs' : 'esm',
    );
  }
  sh('node', [join(scratch, 'consumer-check.cjs')], { cwd: scratch });
  sh('node', [join(scratch, 'consumer-check.mjs')], { cwd: scratch });

  checkCapabilities(scratch);

  // Package-shape validators on the tarball itself.
  sh('npx', ['-y', 'publint', tarball], { cwd: scratch });
  gateAttw(tarball, scratch);

  console.log('package check: all packed consumer checks passed');
}

// @arethetypeswrong gate with a pre-existing-issue allowlist.
//
// New v5 entries must be fully clean under node16 (CJS + ESM) and
// bundler; node10 (legacy, exports-unaware) may only report NoResolution
// for them. The main entry must be clean in every mode.
// size-limit inlines dynamic imports, so it reports the primitives entry
// with its lazily loaded dataset. This budget measures what a consumer
// bundle actually loads up front: the entry plus its static chunks,
// minified and gzipped, with the dataset left in its own lazy chunk.
// The original adoption consumer was 40.5 KiB including ShipStyles.
// Unused part/style factories now tree-shake: keep the complete measurement
// and enforce a 35 KiB cap against the installed tarball's public entry.
// 35 KiB since 5.1.3 (was 34 KiB): room for keeping layered stylesheets
// mounted (cssLayer relayout fix); the measured load was ~34.06 KiB.
// 35.125 KiB (35,968 B) since 5.3.0: the default appearance styles
// LoadError's message and retry button (~100 B; maintainer approved).
const PRIMITIVES_INITIAL_BUDGET_BYTES = 35.125 * 1024;

// One React import per form and file: every further one costs an esbuild
// consumer another copy of React's namespace, held for the page's life.
function checkEsmImportsReactOnce(scratch: string) {
  const esm = join(
    scratch,
    'node_modules',
    'emoji-picker-react',
    'dist',
    'esm',
  );
  for (const name of readdirSync(esm, { recursive: true, encoding: 'utf8' })) {
    if (!name.endsWith('.mjs')) continue;
    const code = readFileSync(join(esm, name), 'utf8');
    for (const form of [/\* as /, /[\w$]/, /\{/]) {
      const statement = new RegExp(
        `^import ${form.source}[^;]*? from "react";$`,
        'gm',
      );
      const count = code.match(statement)?.length ?? 0;
      if (count > 1)
        throw new Error(`${name} has ${count} React imports of one form`);
    }
  }
}

// The ESM build stays plain ESM. A module esbuild has to treat as CommonJS
// (a side-effect file without exports) wraps itself, and the modules it
// imports, in lazy initializers that every ESM consumer then ships.
function checkEsmHasNoWrappers(scratch: string) {
  const esm = join(
    scratch,
    'node_modules',
    'emoji-picker-react',
    'dist',
    'esm',
  );
  const wrapped = readdirSync(esm, {
    recursive: true,
    encoding: 'utf8',
  }).filter(
    (name) =>
      name.endsWith('.mjs') &&
      /\b__(?:commonJS|esm)\(/.test(readFileSync(join(esm, name), 'utf8')),
  );
  if (wrapped.length > 0)
    throw new Error(
      `ESM build wraps modules in lazy initializers: ${wrapped.join(', ')}`,
    );
}

// The ESM files must also load in a page without a bundler, where an import
// map names React and nothing else.
function checkEsmImportsOnlyReact(scratch: string) {
  const esm = join(
    scratch,
    'node_modules',
    'emoji-picker-react',
    'dist',
    'esm',
  );
  const allowed = new Set(['react', 'react-dom', 'react/jsx-runtime']);
  const foreign = readdirSync(esm, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.mjs'))
    .flatMap((name) =>
      ts
        .preProcessFile(readFileSync(join(esm, name), 'utf8'), true, true)
        .importedFiles.map(({ fileName }) => fileName)
        .filter((from) => !from.startsWith('.') && !allowed.has(from))
        .map((from) => `${name} imports ${from}`),
    );
  if (foreign.length > 0)
    throw new Error(`ESM build imports more than React: ${foreign.join(', ')}`);
  console.log('ok: the ESM files import nothing but React');
}

// An app that require()s `/locales` through a bundler must still get one
// chunk per dataset, not all of them in its entry file.
function checkRequiredLocalesStaySplit(scratch: string) {
  const out = mkdtempSync(join(scratch, 'locales-cjs-'));
  writeFileSync(
    join(out, 'entry.js'),
    "const { emojiDataForLocale } = require('emoji-picker-react/locales');\n" +
      'console.log(emojiDataForLocale());\n',
  );
  const metafile = join(out, 'meta.json');
  sh(
    join(repoRoot, 'node_modules', '.bin', 'esbuild'),
    [
      join(out, 'entry.js'),
      '--bundle',
      '--splitting',
      '--format=esm',
      '--minify',
      `--outdir=${join(out, 'dist')}`,
      `--metafile=${metafile}`,
      '--log-level=warning',
    ],
    { cwd: scratch },
  );
  const { outputs } = JSON.parse(readFileSync(metafile, 'utf8')) as {
    outputs: Record<
      string,
      { entryPoint?: string; inputs: Record<string, unknown> }
    >;
  };
  const entry = Object.values(outputs).find((output) =>
    output.entryPoint?.endsWith('entry.js'),
  );
  if (!entry) throw new Error('locales bundle has no entry output');
  const datasets = Object.keys(entry.inputs).filter((input) =>
    input.includes('/dist/data/emojis-'),
  );
  if (datasets.length > 0)
    throw new Error(
      `require('emoji-picker-react/locales') inlines ${datasets.length} dataset files`,
    );
  console.log('ok: a required /locales bundles each dataset on its own');
}

function checkPrimitivesInitialBudget(scratch: string) {
  const out = mkdtempSync(join(scratch, 'primitives-budget-'));
  const consumer = join(out, 'consumer.tsx');
  writeFileSync(
    consumer,
    `import * as React from 'react';
import { Root, Panel, SearchInput, Viewport, List, Loading, LoadError, Empty } from 'emoji-picker-react/primitives';
export const Picker = props => <Root {...props}><Panel><SearchInput /><Viewport><List /><Loading /><LoadError /><Empty /></Viewport></Panel></Root>;`,
  );
  sh(join(repoRoot, 'node_modules', '.bin', 'esbuild'), [
    consumer,
    '--define:process.env.NODE_ENV="production"',
    '--bundle',
    '--splitting',
    '--format=esm',
    '--minify',
    '--external:react',
    '--external:react-dom',
    '--entry-names=entry',
    '--out-extension:.js=.mjs',
    `--outdir=${out}`,
    '--log-level=error',
  ]);
  const files = new Map(
    readdirSync(out).map((name) => [
      name,
      readFileSync(join(out, name), 'utf8'),
    ]),
  );
  const initial = new Set<string>();
  const visit = (name: string) => {
    if (initial.has(name) || !files.has(name)) return;
    initial.add(name);
    const staticImport = /(?:import|from)\s*["']\.\/([^"']+)["']/g;
    let match;
    while ((match = staticImport.exec(files.get(name)!))) visit(match[1]);
  };
  visit('entry.mjs');
  const bytes = [...initial].reduce(
    (sum, name) => sum + gzipSync(files.get(name)!).length,
    0,
  );
  const kb = (bytes / 1024).toFixed(3);
  if (bytes > PRIMITIVES_INITIAL_BUDGET_BYTES) {
    throw new Error(
      `primitives initial load ${bytes} bytes (${kb} KiB) exceeds ${PRIMITIVES_INITIAL_BUDGET_BYTES / 1024} KB (min+gz)`,
    );
  }
  const eager = [...initial].some((name) =>
    // Not one of the default reactions, whose records the entry carries.
    files.get(name)!.includes('face with tears of joy'),
  );
  if (eager)
    throw new Error(
      'primitives + runtime constants eagerly include the dataset',
    );
  const runtime = [...initial].map((name) => files.get(name)).join('\n');
  for (const marker of [
    'M12.8,9.5c.6',
    'epr-btn-clear-search',
    'epr-preview-default-emoji',
  ]) {
    if (runtime.includes(marker))
      throw new Error(
        `minimal consumer retains unused presentation: ${marker}`,
      );
  }
  console.log(
    `ok: primitives + constants initial load ${bytes} bytes (${kb} KiB) min+gz (ShipStyles included; dataset lazy)`,
  );
  return out;
}

function bundleDefaultConsumer(scratch: string) {
  const out = mkdtempSync(join(scratch, 'default-bundle-'));
  const consumer = join(out, 'consumer.tsx');
  writeFileSync(
    consumer,
    `import * as React from 'react';
import EmojiPicker from 'emoji-picker-react';
export const Picker = props => <EmojiPicker {...props} />;`,
  );
  sh(join(repoRoot, 'node_modules', '.bin', 'esbuild'), [
    consumer,
    '--define:process.env.NODE_ENV="production"',
    '--bundle',
    '--splitting',
    '--format=esm',
    '--minify',
    '--external:react',
    '--external:react-dom',
    '--entry-names=entry',
    '--out-extension:.js=.mjs',
    `--outdir=${out}`,
    '--log-level=error',
  ]);
  return out;
}

type Analysis = {
  problems: Record<string, { kind: string }>;
  entrypoints: Record<
    string,
    {
      resolutions: Record<string, { visibleProblems?: Array<number | string> }>;
    }
  >;
};

function readAnalysis(text: string): Analysis {
  const report: unknown = JSON.parse(text);
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === 'object';
  if (!isRecord(report) || !isRecord(report.analysis))
    throw new Error('missing attw analysis');
  const { problems, entrypoints } = report.analysis;
  if (!isRecord(problems) || !isRecord(entrypoints))
    throw new Error('invalid attw analysis');
  for (const problem of Object.values(problems)) {
    if (!isRecord(problem) || typeof problem.kind !== 'string')
      throw new Error('invalid attw problem');
  }
  for (const name of ['.', './primitives', './data', './cdn', './locales']) {
    const entry = entrypoints[name];
    if (!isRecord(entry) || !isRecord(entry.resolutions))
      throw new Error(`missing attw entry ${name}`);
    for (const name of ['node10', 'node16-cjs', 'node16-esm', 'bundler']) {
      const resolution = entry.resolutions[name];
      if (!isRecord(resolution))
        throw new Error(`missing attw resolution ${name}`);
      const ids = resolution.visibleProblems;
      if (
        ids !== undefined &&
        (!Array.isArray(ids) ||
          !ids.every((id) => typeof id === 'number' || typeof id === 'string'))
      ) {
        throw new Error(`invalid attw visible problems ${name}`);
      }
    }
  }
  return report.analysis as Analysis;
}

function gateAttw(tarball: string, cwd: string) {
  // attw shells out to npm internally; it must run from the repository
  // checkout, not the scratch install dir. Its JSON report is redirected
  // to a file: pipe capture truncates large reports on some platforms.
  const reportPath = join(cwd, 'attw-report.json');
  const reportFd = openSync(reportPath, 'w');
  let redirected;
  try {
    redirected = spawnSync(
      'npx',
      ['-y', '@arethetypeswrong/cli', tarball, '-f', 'json'],
      { cwd: repoRoot, encoding: 'utf8', stdio: ['ignore', reportFd, 'pipe'] },
    );
  } finally {
    closeSync(reportFd);
  }
  let stdout = '';
  try {
    stdout = readFileSync(reportPath, 'utf8');
  } catch (error) {
    throw new Error(
      `attw wrote no JSON report (status ${redirected.status}): ${error instanceof Error ? error.message : String(error)}; ${redirected.stderr || 'no stderr'}`,
    );
  }
  if (!stdout.trim() && redirected.status !== 0) {
    throw new Error(
      `attw failed with status ${redirected.status}: ${redirected.stderr || 'no stderr'}`,
    );
  }
  let analysis: Analysis;
  try {
    analysis = readAnalysis(stdout);
  } catch (error) {
    throw new Error(
      `attw produced no JSON report (status ${redirected.status}): ` +
        (error instanceof Error ? error.message : String(error)),
    );
  }
  const problems = analysis.problems ?? {};
  const failures = [];
  // attw infers a minified CJS bundle's exports from the first esbuild
  // `__export(...)` table in the file, which is not necessarily the entry's
  // own (it was the inlined dataset's `default` until the dataset left the
  // CJS graph). FalseExportDefault is therefore accepted only for the
  // entries and resolution modes below, which load those CJS bundles, and
  // only when the packed CJS module provably has the default the types
  // declare. Anywhere else, or without that proof, it fails the gate.
  const FALSE_EXPORT_DEFAULT_EXCEPTIONS = new Set([
    '. node10',
    '. node16-cjs',
    './cdn node16-cjs',
  ]);
  const cjsDefault = new Map<string, boolean>();
  const hasCjsDefault = (entrypoint: string) => {
    if (!cjsDefault.has(entrypoint)) {
      const specifier = join('emoji-picker-react', entrypoint);
      const probe = spawnSync(
        'node',
        [
          '-e',
          `const m = require(${JSON.stringify(specifier)}); process.exit(m.__esModule === true && typeof m.default === 'function' ? 0 : 1)`,
        ],
        { cwd, stdio: 'inherit' },
      );
      cjsDefault.set(entrypoint, probe.status === 0);
    }
    return cjsDefault.get(entrypoint)!;
  };
  const kindsOf = (entrypoint: string, resolution: string) => {
    const resolutions = analysis.entrypoints?.[entrypoint]?.resolutions ?? {};
    const ids = resolutions[resolution]?.visibleProblems ?? [];
    return ids
      .map((id) => problems[String(id)]?.kind ?? `unknown:${id}`)
      .filter(
        (kind) =>
          kind !== 'FalseExportDefault' ||
          !FALSE_EXPORT_DEFAULT_EXCEPTIONS.has(`${entrypoint} ${resolution}`) ||
          !hasCjsDefault(entrypoint),
      );
  };

  for (const entrypoint of ['./primitives', './data', './cdn', './locales']) {
    for (const resolution of ['node16-cjs', 'node16-esm', 'bundler']) {
      for (const kind of kindsOf(entrypoint, resolution)) {
        failures.push(`${entrypoint} ${resolution}: ${kind}`);
      }
    }
    for (const kind of kindsOf(entrypoint, 'node10')) {
      if (kind !== 'NoResolution') {
        failures.push(`${entrypoint} node10: ${kind}`);
      }
    }
  }

  // The main entry supports every resolution mode, node10 included.
  for (const resolution of ['node10', 'node16-cjs', 'node16-esm', 'bundler']) {
    for (const kind of kindsOf('.', resolution)) {
      failures.push(`main entry ${resolution}: ${kind}`);
    }
  }

  if (failures.length > 0) {
    throw new Error('attw gate failed:\n  - ' + failures.join('\n  - '));
  }
  console.log('ok: attw gate (all entries clean)');
}

main();
