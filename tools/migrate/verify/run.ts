// Installs the migration fixtures into a scratch app, type-checks and builds
// them, then drives every before/after pair in Chromium, Firefox and WebKit.
//
//   npx tsx tools/migrate/verify/run.ts [path/to/emoji-picker-react.tgz]
//
// Without an argument it packs this repository (run `npm run build` first).
// Needs network access for the install. Competitors are installed at the
// versions the guides name.
import { execFileSync, spawnSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repo = resolve(__dirname, '../../..');
const migrate = join(repo, 'tools/migrate');
const app = mkdtempSync(join(tmpdir(), 'epr-migrate-'));

function run(command: string, args: string[], cwd = app) {
  console.log(`$ ${command} ${args.join(' ')}`);
  execFileSync(command, args, { cwd, stdio: 'inherit' });
}

// The Frimousse guide prints these fixtures; a guide that drifts from what
// is tested here fails.
const guide = readFileSync(
  join(repo, 'docs/v5/MIGRATING_FROM_FRIMOUSSE.md'),
  'utf8',
);
for (const version of ['before', 'after']) {
  const dir = join(migrate, 'fixtures/frimousse', version);
  // The shadcn/ui and custom-row ports are linked from the guide, not printed.
  for (const file of ['BasicPicker', 'GridPicker', 'EditorPicker']) {
    if (!guide.includes(readFileSync(join(dir, `${file}.tsx`), 'utf8')))
      throw new Error(
        `guide differs from fixtures/frimousse/${version}/${file}`,
      );
  }
}

let tarball = process.argv[2] && resolve(process.argv[2]);
if (!tarball) {
  const out = execFileSync(
    'npm',
    ['pack', '--ignore-scripts', '--json', '--pack-destination', app],
    { cwd: repo, encoding: 'utf8' },
  );
  tarball = join(app, JSON.parse(out)[0].filename);
}

cpSync(join(migrate, 'verify/app'), app, { recursive: true });
cpSync(join(migrate, 'fixtures'), join(app, 'fixtures'), { recursive: true });
mkdirSync(join(app, 'public'));
writeFileSync(
  join(app, 'public/shipit.svg'),
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5" fill="#2563eb"/></svg>',
);
writeFileSync(
  join(app, 'package.json'),
  JSON.stringify({ name: 'fixtures', private: true, type: 'module' }),
);

const react = ['react@19', 'react-dom@19', '@types/react@19'];
run('npm', [
  'install',
  '--no-audit',
  '--no-fund',
  ...react,
  '@types/react-dom@19',
  'typescript@5.9',
  'vite@8',
  tarball,
  'frimousse@0.4.0',
  'emojibase-data@17',
  // What the shadcn/ui component needs.
  'tailwindcss@4',
  '@tailwindcss/vite@4',
  'lucide-react',
  'clsx',
  'tailwind-merge',
]);

// The guide states that this install fails under React 19; record it.
const strict = spawnSync(
  'npm',
  [
    'install',
    '--no-audit',
    '--no-fund',
    '--dry-run',
    '@emoji-mart/react@1.1.1',
  ],
  { cwd: app, encoding: 'utf8' },
);
console.log(
  `@emoji-mart/react without --legacy-peer-deps: exit ${strict.status}, ` +
    (strict.stderr.includes('ERESOLVE') ? 'ERESOLVE' : 'no ERESOLVE'),
);
run('npm', [
  'install',
  '--no-audit',
  '--no-fund',
  '--legacy-peer-deps',
  'emoji-mart@5.6.0',
  '@emoji-mart/react@1.1.1',
  '@emoji-mart/data@1.2.1',
]);
run('npm', ['ls', '--depth=0']);
run('npx', ['tsc', '-p', 'tsconfig.json']);
run('npx', ['vite', 'build']);

const result = spawnSync(
  'npx',
  ['playwright', 'test', '-c', 'tools/migrate/verify/playwright.config.ts'],
  {
    cwd: repo,
    stdio: 'inherit',
    env: { ...process.env, MIGRATE_APP: app },
  },
);
console.log(`scratch app kept at ${app}`);
process.exit(result.status ?? 1);
