// `npm run demo:composer` from the repository root: build the library, pack
// it, install the tarball into this app (as a consumer would) and serve the
// production build. `--prepare` stops before serving.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));
const packDir = `${here}.pack`;
const run = (args, cwd) => execFileSync('npm', args, { cwd, stdio: 'inherit' });

// PORT picks the port; checked first, so a taken one fails before the build.
const serve = !process.argv.includes('--prepare');
const port = Number(process.env.PORT ?? 4250);
function fail(message) {
  console.error(`\ndemo:composer: ${message}\n`);
  process.exit(1);
}
if (serve) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    fail(`PORT must be a number from 1 to 65535, not "${process.env.PORT}".`);
  }
  await new Promise((resolve) => {
    const probe = createServer()
      .once('error', (error) =>
        fail(
          error.code === 'EADDRINUSE'
            ? `port ${port} is already in use. Stop what is using it, or pick another: PORT=${port === 65535 ? 4250 : port + 1} npm run demo:composer`
            : `cannot listen on port ${port}: ${error.message}`,
        ),
      )
      .listen(port, '127.0.0.1', () => probe.close(resolve));
  });
}

// EPR_TARBALL=<file.tgz> runs the demo against an already published artifact.
let tarball = process.env.EPR_TARBALL;
if (!tarball) {
  run(['run', 'build'], root);
  rmSync(packDir, { recursive: true, force: true });
  mkdirSync(packDir, { recursive: true });
  run(['pack', '--ignore-scripts', '--pack-destination', packDir], root);
  tarball = `${packDir}/${readdirSync(packDir).find((f) => f.endsWith('.tgz'))}`;
}
run(['ci', '--ignore-scripts', '--no-audit', '--no-fund'], here);
run(
  [
    'install',
    '--no-save',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    tarball,
  ],
  here,
);
for (const script of ['data', 'typecheck', 'build']) run(['run', script], here);
if (serve) {
  console.log(`\nDemo: http://127.0.0.1:${port}/  (Ctrl+C to stop)\n`);
  run(['run', 'preview', '--', '--port', String(port)], here);
}
