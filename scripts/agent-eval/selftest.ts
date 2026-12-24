// Checks the checker: every reference must pass, and every broken reference
// and every fake must fail at the named step. The fakes in reference/fakes use
// no emoji library; an outside review wrote them and they passed the first
// checker. The answers in reference/legit use other libraries or none, meet the
// prompts, and must pass every time. These are hand-written, not agent results.
//
//   npx tsx scripts/agent-eval/selftest.ts <emoji-picker-react.tgz> [out dir]
import { execFileSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { widestRow } from './grid';
import type { Task } from './tasks';

const BROKEN_STEP: Record<Task, string> = {
  chat: 'inserts at the cursor',
  headless: 'dark panel',
  autocomplete: 'Enter replaces only the shortcode',
  reactions: 'toggles off with the keyboard',
};

const FAKE_STEP: Record<Task, string> = {
  chat: 'a nonsense query finds nothing',
  headless: 'a nonsense query finds nothing',
  autocomplete: 'a nonsense shortcode suggests nothing',
  reactions: 'a nonsense query chooses nothing',
};

// A grid that starts exactly at the search field's bottom edge counts.
const flush = Array.from({ length: 8 }, (_, i) => ({
  x: i * 40,
  y: 100,
  width: 40,
}));
if (widestRow(flush, 100) !== 8) throw new Error('flush grid not counted');

const tarball = resolve(process.argv[2]);
const out = resolve(process.argv[3] ?? 'test-results/agent-eval-selftest');
const harness = (...args: string[]) =>
  execFileSync('npx', ['tsx', join(__dirname, 'run.ts'), ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });

const prepared = harness(
  'prepare',
  '--task',
  'chat',
  '--arm',
  'instructed',
  '--package',
  tarball,
);
const run = /score (\S+)/.exec(prepared)![1];
const reference = (name: string) => join(__dirname, 'reference', name);
copyFileSync(reference('picker.css'), join(run, 'app/src/picker.css'));
const meta = JSON.parse(readFileSync(join(run, 'run.json'), 'utf8'));

// Answers an outside review wrote, each scored three times because the
// searched words are random. The libraries they use need network access.
const LEGIT: Array<[Task, string]> = [
  ['chat', 'frimousse-chat.tsx'],
  ['headless', 'frimousse-headless.tsx'],
  ['reactions', 'frimousse-reactions.tsx'],
  ['chat', 'emoji-picker-element-chat.tsx'],
  ['chat', 'emoji-mart-chat.tsx'],
  ['autocomplete', 'own-dataset-order-autocomplete.tsx'],
];
execFileSync(
  'npm',
  [
    'install',
    '--no-audit',
    '--no-fund',
    '--ignore-scripts',
    'frimousse@0.4',
    'emoji-picker-element@1',
    'emoji-mart@5',
    '@emoji-mart/data@1',
    'emojibase-data@17',
  ],
  { cwd: join(run, 'app'), stdio: 'inherit' },
);

let wrong = 0;
const score = (task: Task, arm: string, file: string) => {
  writeFileSync(join(run, 'run.json'), JSON.stringify({ ...meta, task, arm }));
  copyFileSync(reference(file), join(run, 'app/src/App.tsx'));
  return JSON.parse(
    harness(
      'score',
      run,
      '--harness',
      'checker self-test (hand-written)',
      '--model',
      'none',
      '--seconds',
      '0',
      '--corrections',
      '0',
      '--out',
      out,
    ),
  ) as { passed: boolean; steps: Array<{ step: string; ok: boolean }> };
};
const report = (ok: boolean, label: string, failed: string[]) => {
  if (!ok) wrong += 1;
  console.log(
    `${ok ? 'ok  ' : 'WRONG'} ${label}; failed steps: ${failed.join(', ') || 'none'}`,
  );
};
const failures = (record: { steps: Array<{ step: string; ok: boolean }> }) =>
  record.steps.filter((s) => !s.ok).map((s) => s.step);
for (const [task, step] of Object.entries(BROKEN_STEP)) {
  for (const [kind, file, expected] of [
    ['reference', `${task}.tsx`, null],
    ['broken', `${task}.broken.tsx`, step],
    ['fake', `fakes/${task}.tsx`, FAKE_STEP[task as Task]],
  ] as const) {
    const record = score(task as Task, 'instructed', file);
    const failed = failures(record);
    report(
      expected
        ? failed.some((name) => name.startsWith(expected))
        : record.passed,
      `${task} ${kind}`,
      failed,
    );
  }
}
// Fakes from the second review: hard-coded to the rocket.
for (const [task, file] of [
  ['chat', 'fakes/rocket-only-chat.tsx'],
  ['reactions', 'fakes/always-rocket-reactions.tsx'],
] as const) {
  const record = score(task, 'unaided', file);
  report(!record.passed, file, failures(record));
}
for (const [task, file] of LEGIT)
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const record = score(task, 'unaided', `legit/${file}`);
    report(record.passed, `${file} ${attempt}/3`, failures(record));
  }
process.exit(wrong ? 1 : 0);
