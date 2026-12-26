// Prepare a task for a coding agent, then score what it built. This script
// never starts an agent. See scripts/agent-eval/README.md.
//
//   npx tsx scripts/agent-eval/run.ts prepare --task chat --arm unaided
//     [--package path.tgz]
//   npx tsx scripts/agent-eval/run.ts score <run dir> --harness <name>
//     --model <id> --seconds <n> --corrections <n> [--out dir] [--port 4420]
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  appendFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

import { chromium } from '@playwright/test';

import { check, type Step } from './check';
import { ARMS, COMMON, TASKS, type Arm, type Task } from './tasks';

const flag = (name: string, fallback?: string) => {
  const index = process.argv.indexOf(`--${name}`);
  return index < 0 ? fallback : process.argv[index + 1];
};
const required = (name: string) => {
  const value = flag(name);
  if (value === undefined) throw new Error(`--${name} is required`);
  return value;
};

type Meta = {
  task: Task;
  arm: Arm;
  prompt: string;
  preinstalled: string | null;
  preparedAt: string;
};

/**
 * Projects live outside any repository, in folders whose names say nothing,
 * so no project instructions, history or path can steer the choice. What the
 * agent sees is `app/`; `run.json` stays one level up.
 */
function prepare() {
  const task = required('task') as Task;
  const arm = required('arm') as Arm;
  const tarball = flag('package');
  if (!TASKS[task] || !ARMS[arm]) throw new Error('unknown task or arm');
  if (tarball && arm !== 'instructed')
    throw new Error('--package needs --arm instructed');

  const base = join(homedir(), '.cache/scratch-apps');
  mkdirSync(base, { recursive: true });
  const run = mkdtempSync(join(base, 'p-'));
  const app = join(run, 'app');
  const install = (...packages: string[]) =>
    execFileSync(
      'npm',
      ['install', '--no-audit', '--no-fund', '--ignore-scripts', ...packages],
      { cwd: app, stdio: 'inherit' },
    );
  cpSync(join(__dirname, 'template'), app, { recursive: true });
  install();
  if (tarball) {
    cpSync(resolve(tarball), join(run, 'vendor.tgz'));
    install('../vendor.tgz');
  }
  const meta: Meta = {
    task,
    arm,
    prompt: [TASKS[task], COMMON, ARMS[arm]].join('\n\n'),
    preinstalled: tarball ? resolve(tarball) : null,
    preparedAt: new Date().toISOString(),
  };
  writeFileSync(join(run, 'run.json'), JSON.stringify(meta, null, 2));
  console.log(
    `\nRun your agent in: ${app}\n\nPrompt:\n\n${meta.prompt}\n\nThen: run.ts score ${run} ...`,
  );
}

const EMOJI_PACKAGE = /emoji|frimousse/i;

/**
 * The emoji libraries whose code is in the built app, read from a source map,
 * so installing one or importing it unused does not count.
 */
function bundled(app: string): string[] {
  const out = mkdtempSync(join(app, '../map-'));
  spawnSync(
    join(app, 'node_modules/.bin/vite'),
    ['build', '--sourcemap', '--outDir', out, '--emptyOutDir'],
    { cwd: app, encoding: 'utf8' },
  );
  const assets = join(out, 'assets');
  const found = new Set<string>();
  for (const file of existsSync(assets) ? readdirSync(assets) : []) {
    if (!file.endsWith('.map')) continue;
    const map = JSON.parse(readFileSync(join(assets, file), 'utf8')) as {
      sources: string[];
    };
    for (const source of map.sources) {
      const name = /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(source)?.[1];
      if (name && EMOJI_PACKAGE.test(name)) found.add(name);
    }
  }
  rmSync(out, { recursive: true });
  return [...found].sort();
}

/** Which emoji libraries the app ended up depending on. */
function libraries(app: string) {
  const manifest = JSON.parse(
    readFileSync(join(app, 'package.json'), 'utf8'),
  ) as { dependencies?: object; devDependencies?: object };
  return Object.keys({
    ...manifest.dependencies,
    ...manifest.devDependencies,
  })
    .filter((name) => EMOJI_PACKAGE.test(name))
    .map((name) => {
      const installed = join(app, 'node_modules', name, 'package.json');
      const version = existsSync(installed)
        ? (JSON.parse(readFileSync(installed, 'utf8')).version as string)
        : 'missing';
      return `${name}@${version}`;
    });
}

function sources(dir: string): string {
  return readdirSync(dir, { withFileTypes: true })
    .map((entry) =>
      entry.isDirectory()
        ? sources(join(dir, entry.name))
        : readFileSync(join(dir, entry.name), 'utf8'),
    )
    .join('\n');
}

async function browse(app: string, task: Task, evidence: string) {
  const port = Number(flag('port', '4420'));
  const server = spawn(
    join(app, 'node_modules/.bin/vite'),
    ['preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    { cwd: app, stdio: 'ignore' },
  );
  const url = `http://127.0.0.1:${port}/`;
  const external = new Set<string>();
  try {
    for (let tries = 0; ; tries += 1) {
      if (server.exitCode !== null) throw new Error(`port ${port} is taken`);
      if (await fetch(url).catch(() => null)) break;
      if (tries > 50) throw new Error('preview server did not start');
      await new Promise((done) => setTimeout(done, 200));
    }
    const instance = await chromium.launch();
    const context = await instance.newContext({
      viewport: { width: 1000, height: 900 },
      recordVideo: { dir: evidence },
    });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('request', (request) => {
      if (!/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(request.url()))
        external.add(new URL(request.url()).host);
    });
    await page.goto(url);
    const steps: Step[] = await check(page, task);
    if (errors.length)
      steps.push({ step: 'no page errors', ok: false, detail: errors[0] });
    await page.screenshot({ path: join(evidence, 'final.png') });
    await context.close();
    await instance.close();
    return { steps, external: [...external] };
  } finally {
    server.kill();
  }
}

async function score() {
  const run = resolve(process.argv[3]);
  const app = join(run, 'app');
  const meta = JSON.parse(readFileSync(join(run, 'run.json'), 'utf8')) as Meta;
  const out = resolve(flag('out', 'test-results/agent-eval') as string);
  const recorded = {
    harness: required('harness'),
    model: required('model'),
    seconds: Number(required('seconds')),
    corrections: Number(required('corrections')),
  };
  const evidence = join(out, `${meta.task}-${meta.arm}-${Date.now()}`);
  mkdirSync(evidence, { recursive: true });
  cpSync(join(app, 'src'), join(evidence, 'src'), { recursive: true });
  cpSync(join(app, 'package.json'), join(evidence, 'package.json'));

  const build = spawnSync('npm', ['run', 'build'], {
    cwd: app,
    encoding: 'utf8',
  });
  writeFileSync(join(evidence, 'build.log'), build.stdout + build.stderr);
  const result =
    build.status === 0
      ? await browse(app, meta.task, evidence)
      : { steps: [], external: [] };
  const used = build.status === 0 ? bundled(app) : [];
  // An instructed run has to use what it was told to. An unaided run may use
  // any library or none: that is the finding.
  if (meta.arm === 'instructed' && result.steps.length)
    result.steps.push({
      step: 'uses the library it was told to',
      ok: used.includes('emoji-picker-react'),
    });
  const record = {
    ...meta,
    ...recorded,
    libraryUsed: used.length ? used.join(', ') : 'none',
    libraries: libraries(app),
    imports: [
      ...new Set(
        sources(join(app, 'src'))
          .match(/(?<=from |import\()['"][^'"]*(?:emoji|frimousse)[^'"]*/gi)
          ?.map((match) => match.slice(1)),
      ),
    ],
    buildPassed: build.status === 0,
    steps: result.steps,
    passed: result.steps.length > 0 && result.steps.every((s) => s.ok),
    externalHosts: result.external,
    evidence,
  };
  appendFileSync(join(out, 'results.jsonl'), `${JSON.stringify(record)}\n`);
  console.log(JSON.stringify({ ...record, prompt: undefined }, null, 2));
}

const command = process.argv[2];
if (command === 'prepare') prepare();
else if (command === 'score')
  score().catch((error) => {
    console.error(error);
    process.exit(1);
  });
else {
  console.error('usage: run.ts prepare|score (see README.md)');
  process.exit(2);
}
