import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

import { packEntry } from '../packOutput';

// The `/cdn` entry fetches its dataset from a URL pinned to the package
// version at build time. semantic-release writes the release version after
// CI has built, so the published files are right only if the build runs
// again while npm packs the release. This proves it for the tarball itself,
// before anything is uploaded:
//
// - As `postpack` it runs inside every `npm pack` and `npm publish` of the
//   package directory (semantic-release publishes the directory), after npm
//   has built the tarball and before `npm publish` uploads it (a failure
//   aborts the publish). It packs the same tree again without scripts and
//   requires the result to have the integrity npm reported for its own
//   tarball (npm_package_integrity, required as the hook): byte for byte
//   the artifact npm is about to publish. Publishing an existing tarball
//   runs no lifecycle scripts, so run this by hand on that file first.
// - It then unpacks that tarball. Every pinned dataset URL in its
//   JavaScript must name the tarball's own version, and the `/cdn` entry's
//   own module graph (ESM and CommonJS, followed through its imports) must
//   contain one: a pin elsewhere in the package does not count.
//
// Run by hand against a tarball: tsx scripts/package-check/verifyReleaseArtifact.ts <file.tgz>

const PINNED =
  /cdn\.jsdelivr\.net\/npm\/emoji-picker-react@([^/"'`]+)\/dist\/data\//g;

// Relative module specifiers in built JavaScript: static and dynamic
// imports, re-exports and require().
const RELATIVE_IMPORT =
  /(?:\bfrom|\bimport|\brequire)\s*\(?\s*["'](\.{1,2}\/[^"']+)["']/g;

/** The files `/cdn` loads, per format, from the package root. */
export const CDN_ENTRIES = ['dist/esm/cdn.mjs', 'dist/cdn/index.js'];

export class ArtifactError extends Error {}

function fail(message: string): never {
  throw new ArtifactError(message);
}

function run(command: string, args: string[], cwd: string): string {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) {
    fail(`${command} ${args.join(' ')}\n${result.stderr}`);
  }
  return result.stdout;
}

function* files(directory: string): Generator<string> {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else yield path;
  }
}

/** Every file reachable from `entry` through relative imports, entry first. */
export function moduleGraph(root: string, entry: string): string[] {
  const seen = new Set<string>();
  const queue = [resolve(root, entry)];
  while (queue.length > 0) {
    const file = queue.shift()!;
    if (seen.has(file)) continue;
    if (!existsSync(file))
      fail(`${relative(root, file)} is imported but missing`);
    seen.add(file);
    for (const match of readFileSync(file, 'utf8').matchAll(RELATIVE_IMPORT)) {
      queue.push(resolve(dirname(file), match[1]));
    }
  }
  return [...seen].map((file) => relative(root, file));
}

/**
 * Checks an unpacked package (the folder holding package.json): every pin
 * names its version, and each `/cdn` entry's module graph holds one.
 * Returns the version and the files that pin it.
 */
export function verifyUnpacked(root: string) {
  const { version } = JSON.parse(
    readFileSync(join(root, 'package.json'), 'utf8'),
  ) as { version: string };

  const found = new Map<string, string[]>();
  for (const path of files(join(root, 'dist'))) {
    if (!/\.(c?js|mjs)$/.test(path)) continue;
    for (const match of readFileSync(path, 'utf8').matchAll(PINNED)) {
      const file = relative(root, path);
      found.set(file, [...(found.get(file) ?? []), match[1]]);
    }
  }

  const wrong = [...found].filter(([, versions]) =>
    versions.some((pinned) => pinned !== version),
  );
  if (wrong.length > 0) {
    fail(
      `version ${version} pins ${wrong
        .map(([file, versions]) => `${file} -> ${versions.join(', ')}`)
        .join('; ')}`,
    );
  }
  for (const entry of CDN_ENTRIES) {
    if (!existsSync(join(root, entry))) fail(`${entry} is missing`);
    if (!moduleGraph(root, entry).some((file) => found.has(file))) {
      fail(`${entry} reaches no pinned dataset URL`);
    }
  }
  return { version, pinned: [...found.keys()] };
}

/**
 * The integrity the repacked tarball must match: npm's, when this runs as
 * the postpack hook. As the hook it is required, so a missing value fails
 * instead of skipping the comparison.
 */
export function expectedIntegrity(
  env: NodeJS.ProcessEnv,
  tarballArgument: string | undefined,
): string | undefined {
  if (tarballArgument) return undefined;
  const integrity = env.npm_package_integrity;
  if (env.npm_lifecycle_event === 'postpack' && !integrity) {
    fail('npm provided no npm_package_integrity to compare the tarball with');
  }
  return integrity;
}

function main() {
  const packageRoot = join(__dirname, '..', '..');
  const scratch = mkdtempSync(join(tmpdir(), 'epr-release-artifact-'));
  try {
    let tarball = process.argv[2];
    const integrity = expectedIntegrity(process.env, tarball);

    if (!tarball) {
      const packed = packEntry(
        JSON.parse(
          run(
            'npm',
            // --dry-run=false: under `npm publish --dry-run` the setting is
            // inherited, and a dry pack writes no tarball to inspect.
            [
              'pack',
              '--ignore-scripts',
              '--dry-run=false',
              '--json',
              '--pack-destination',
              scratch,
            ],
            packageRoot,
          ),
        ),
      ) as { filename?: unknown; integrity?: unknown } | undefined;
      if (typeof packed?.filename !== 'string') {
        fail('npm pack --json named no tarball');
      }
      tarball = join(scratch, packed.filename);
      if (integrity && packed.integrity !== integrity) {
        fail(
          `repacked ${packed.integrity}, but npm is publishing ${integrity}`,
        );
      }
    }

    run('tar', ['-xzf', tarball, '-C', scratch], packageRoot);
    const { version, pinned } = verifyUnpacked(join(scratch, 'package'));
    console.log(
      `ok: release artifact ${version}${integrity ? ' (integrity matches npm)' : ''}: ` +
        `${pinned.join(', ')} pin @${version}; ${CDN_ENTRIES.join(' and ')} reach them`,
    );
  } catch (error) {
    if (!(error instanceof ArtifactError)) throw error;
    console.error(`release artifact check failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

// Run as a script (postpack, or by hand); importing it, as the tests do,
// runs nothing.
if (typeof module !== 'undefined' && require.main === module) main();
