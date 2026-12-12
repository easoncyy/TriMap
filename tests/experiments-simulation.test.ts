import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  ideal,
  turning,
  sample,
  series,
  summarize,
  strategies,
  type Config,
} from '../src/content/experiments/simulation.ts';

test('A1 arbitrary headings and delays obey vΔt, including threshold equality', () => {
  for (const seed of [0, 65, 1234])
    for (const speed of [0, 200, 430]) {
      const c = { ...ideal, seed, speed };
      for (const r of series(c, 120)) {
        assert.ok(Math.abs(r.error - speed / 10) < 1e-9);
        assert.equal(r.within, speed <= 200);
        assert.ok(sample({ ...c, strategy: 'velocity' }, r.frame).error < 1e-9);
      }
    }
});
test('paired trajectory, noise, nonnegative latency and refresh clock', () => {
  for (let i = 0; i < 100; i++) {
    const c = { ...turning, holdMs: 172, jitter: 300 };
    const r = sample(c, i);
    assert.ok(r.latencyMs >= 0);
    for (const strategy of Object.keys(strategies) as Config['strategy'][]) {
      const v = sample({ ...c, strategy }, i);
      assert.deepEqual(v.target, r.target);
      assert.equal(r.jitterMs, v.jitterMs);
      if (strategy === 'hold') assert.deepEqual(v.seen, r.seen);
      if (strategy === 'refresh') assert.equal(v.ageMs, v.latencyMs + 22);
    }
  }
});
test('replay every published CSV row with laboratory kernel and reproduce statistics', () => {
  const path = new URL('../public/experiments/a/', import.meta.url);
  const data = JSON.parse(readFileSync(new URL('summary.json', path), 'utf8'));
  const csv = readFileSync(new URL('raw.csv', path), 'utf8').trim().split('\n').slice(1);
  let i = 0;
  for (const { id, config, residual, ...metrics } of data.results) {
    const rows = data.seeds.flatMap((seed: number) =>
      series({ ...config, seed }, data.frames).map((r) => {
        const row = csv[i++].split(',');
        assert.deepEqual(row.slice(0, 3), [id, String(seed), String(r.frame)]);
        const expected = [
          r.timeMs,
          r.jitterMs,
          r.latencyMs,
          r.ageMs,
          r.target.x,
          r.target.y,
          r.seen.x,
          r.seen.y,
          r.previous.x,
          r.previous.y,
          r.predicted.x,
          r.predicted.y,
          r.error,
          +r.within,
        ];
        expected.forEach((v, j) =>
          assert.ok(Math.abs(Number(row[j + 3]) - v) < 1e-9, id + ' frame ' + r.frame),
        );
        if (r.theory === null) assert.equal(row[17], '');
        else assert.ok(Math.abs(Number(row[17]) - r.theory) < 1e-9);

        return r;
      }),
    );
    for (const [key, v] of Object.entries(summarize(rows))) {
      assert.ok(Math.abs(v - metrics[key]) < 1e-9, id + ' ' + key);
    }
    if (id.startsWith('A1')) assert.ok(residual < 1e-9);
  }
  assert.equal(i, csv.length);
});

import { detectionSchema } from '../src/content/experiments/report.ts';
import moduleData from '../src/content/experiments/index.ts';
test('published content includes only simulation results and CPU test stays separate', () => {
  const path = new URL('../src/content/experiments/runs/fixture-cpu/summary.json', import.meta.url);
  const data = detectionSchema.parse(JSON.parse(readFileSync(path, 'utf8')));
  assert.equal(data.kind, 'fixture');
  assert.equal(detectionSchema.safeParse({ ...data, sizes: [] }).success, false);
  assert.deepEqual(
    moduleData.experiments.map((e) => [e.id, e.state, e.results.length]),
    [
      ['exp-a', 'completed', 1],
      ['exp-b', 'planned', 0],
      ['exp-c', 'planned', 0],
    ],
  );
});


test('B/C report fields exclude file metadata and require matching weights and repeat counts', () => {
  for (const device of ['cpu', 'mps']) {
    const path = new URL(`../src/content/experiments/runs/fixture-${device}/summary.json`, import.meta.url);
    const report = JSON.parse(readFileSync(path, 'utf8'));
    const safe = detectionSchema.parse({ ...report, filename: 'PRIVATE_MARKER' });
    assert.equal(safe.kind, 'fixture');
    assert.ok(!JSON.stringify(safe).includes('PRIVATE_MARKER'));
    for (const change of [{ sha256: 'other' }, { repeats: 99 }, { memoryType: 'PRIVATE_MARKER' }]) {
      assert.equal(detectionSchema.safeParse({ ...report, ...change }).success, false);
    }
  }
});

test('while B/C are pending, only registered A artifacts are web-accessible', () => {
  const root = new URL('../public/experiments/', import.meta.url);
  assert.deepEqual(readdirSync(root), ['a']);
  const files = readdirSync(new URL('a/', root), { withFileTypes: true });
  const relative = files.map((f) => {
    assert.equal(f.isFile(), true);
    assert.equal(f.isSymbolicLink(), false);
    const body = readFileSync(new URL(f.name, new URL('a/', root)), 'utf8');
    assert.doesNotMatch(body, /(?:\b[A-Z]:[\\/]|\/(?:Users|home|private|var|tmp)\/|[\w.-]+@[\w.-]+\.[a-z]+|data:image|fixture)/i);
    return f.name;
  });
  assert.deepEqual(relative.sort(), ['comparison.svg', 'raw.csv', 'summary.json']);
});
