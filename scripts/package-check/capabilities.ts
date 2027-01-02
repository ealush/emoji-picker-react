import process from 'node:process';
// "A part that is not mounted is not behavior that is gone" (#645).
//
// Bundles compositions that import only Root, Viewport, List and hooks from
// the INSTALLED package (minified, tree-shaken, as an application would),
// then drives them in jsdom: search, tones, variants, category navigation
// and load retry must work without their optional parts.
//
// Run by check:package, or against any tarball:
//   npx tsx scripts/package-check/capabilities.ts path/to/package.tgz
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { buildSync } from 'esbuild';

import { compileFixture } from '../compileFixture.js';

function run(command: string, args: string[], cwd: string) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (result.status !== 0) {
    throw new Error(`command failed: ${command} ${args.join(' ')}`);
  }
}

/** `scratch` already has the package, react, react-dom and jsdom installed. */
export function checkCapabilities(scratch: string) {
  const bundle = join(scratch, 'capabilities-consumer.mjs');
  buildSync({
    entryPoints: [join(__dirname, 'capabilities-consumer.tsx')],
    outfile: bundle,
    bundle: true,
    format: 'esm',
    minify: true,
    jsx: 'automatic',
    external: ['react', 'react-dom', 'react/jsx-runtime'],
    define: { 'process.env.NODE_ENV': '"production"' },
    // Resolve the package from the scratch install, never from this checkout.
    nodePaths: [join(scratch, 'node_modules')],
    tsconfigRaw: { compilerOptions: {} },
    logLevel: 'error',
  });
  // The point of the check: the optional parts really are not in there.
  const code = readFileSync(bundle, 'utf8');
  for (const marker of [
    'epr-status-search-results', // SearchInput
    'epr-skin-tone-host', // SkinTone
    'epr-category-nav-vertical', // CategoryNav
    'preview-default-emoji', // Preview
    'load-error', // LoadError
    'eprBar', // Reactions, and with it the default bar's records
  ]) {
    // structuralStyles names load-error in one selector, and Root reads the
    // bar's mark; the part adds more.
    const limit = marker === 'load-error' || marker === 'eprBar' ? 1 : 0;
    const found = code.split(marker).length - 1;
    if (found > limit) {
      throw new Error(`capabilities consumer bundled ${marker} (${found}x)`);
    }
  }
  const harness = join(scratch, 'capabilities-check.mjs');
  compileFixture(join(__dirname, 'capabilities-check.mts'), harness, 'esm');
  run('node', [harness, bundle], scratch);
}

function main(tarball: string) {
  const scratch = mkdtempSync(join(tmpdir(), 'epr-capabilities-'));
  writeFileSync(join(scratch, 'package.json'), '{"private":true}');
  run(
    'npm',
    [
      'install',
      '--no-audit',
      '--no-fund',
      '--no-save',
      resolve(tarball),
      'react@19',
      'react-dom@19',
      'jsdom@24',
    ],
    scratch,
  );
  checkCapabilities(scratch);
}

if (require.main === module) main(process.argv[2]);
