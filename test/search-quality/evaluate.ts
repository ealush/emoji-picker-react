// npx tsx test/search-quality/evaluate.ts [--competitors DIR] [--json FILE]
//   [--failures]   lists failing development queries (never held-out ones)
//   [--held-out]   also scores the held-out split. Only for a finished change:
//                  looking at it while tuning makes it worthless.
// Reported per class only: a total mostly reflects the class sizes. An engine
// that throws has failed the query. Latency is not comparable across engines.
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';

import type { CorpusQuery } from './build-corpus';
import { competitors } from './competitors';
import { cldrEngine, Engine, ours, read } from './engines';

const argument = (name: string) => {
  const at = process.argv.indexOf(name);
  return at < 0 ? undefined : process.argv[at + 1];
};

const splits: CorpusQuery['split'][] = process.argv.includes('--held-out')
  ? ['dev', 'heldout']
  : ['dev'];

type Result = CorpusQuery & { found: string[]; ms: number; error?: string };

function summarize(results: Result[]) {
  const positive = results.filter((r) => r.accept.length);
  const negative = results.filter((r) => !r.accept.length);
  const hit = (k: number) =>
    positive.filter(
      (r) =>
        !r.error && r.found.slice(0, k).some((id) => r.accept.includes(id)),
    ).length;
  const times = results.map((r) => r.ms).sort((a, b) => a - b);
  const at = (q: number) =>
    +(
      times[Math.min(times.length - 1, Math.floor(q * times.length))] ?? 0
    ).toFixed(3);
  return {
    n: results.length,
    positive: positive.length,
    top1: hit(1),
    top5: hit(5),
    zero: positive.filter((r) => !r.found.length).length,
    negative: negative.length,
    falsePositive: negative.filter((r) => !r.error && r.found.length).length,
    negativePassed: negative.filter((r) => !r.error && !r.found.length).length,
    errors: results.filter((r) => r.error).length,
    p50ms: at(0.5),
    p95ms: at(0.95),
  };
}

async function evaluate(engine: Engine, queries: CorpusQuery[]) {
  // Load every locale before timing anything.
  for (const locale of new Set(queries.map((q) => q.locale)))
    await engine.search('warmup', locale, false);
  const results: Result[] = [];
  for (const query of queries) {
    const start = performance.now();
    let found: string[] = [];
    let error: string | undefined;
    try {
      found = await engine.search(
        query.query,
        query.locale,
        query.class === 'custom',
      );
    } catch (thrown) {
      error = String(thrown);
    }
    results.push({ ...query, found, error, ms: performance.now() - start });
  }
  return results;
}

async function main() {
  const corpus = read('corpus.json') as { queries: CorpusQuery[] };
  const queries = corpus.queries.filter((q) => splits.includes(q.split));
  const dir = argument('--competitors');
  const engines = [
    ...ours,
    ...(dir ? [cldrEngine(dir), ...(await competitors(dir))] : []),
  ];
  const report: Record<string, unknown> = {};
  for (const engine of engines) {
    const own = queries.filter(
      (q) => engine.locales?.includes(q.locale) ?? true,
    );
    const results = await evaluate(engine, own);
    const groups: Record<string, ReturnType<typeof summarize>> = {};
    for (const kind of new Set(own.map((q) => q.class)))
      for (const split of splits)
        groups[`${split}/${kind}`] = summarize(
          results.filter((r) => r.class === kind && r.split === split),
        );
    report[engine.name] = groups;
    console.log(`\n${engine.name}`);
    console.table(groups);
    if (process.argv.includes('--failures') && engine.name === 'epr-picker')
      for (const r of results) {
        const ok =
          !r.error &&
          (r.accept.length
            ? r.found.slice(0, 5).some((id) => r.accept.includes(id))
            : !r.found.length);
        if (!ok && r.split === 'dev')
          console.log(
            r.class,
            r.locale,
            JSON.stringify(r.query),
            r.found.slice(0, 3).join(' ') || '(none)',
          );
      }
  }
  const out = argument('--json');
  if (out) writeFileSync(out, JSON.stringify(report, null, 1));
  // fake-indexeddb keeps the process alive.
  process.exit(0);
}

void main();
