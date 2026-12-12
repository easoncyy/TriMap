import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { observations } from '../src/content/cognition/evidence.ts';
import { researchRecords } from '../src/content/revisions/index.ts';

// The isolated cognition branch has no laboratory files. Read the published Git
// object directly in that case. An explicit checkout must supply its own CSV.
const csvPath = 'public/experiments/a/raw.csv';
const commit = 'f545713d6a0d7b83da56f75cb68de18819ab10cb';
function readMotionCSV() {
  const lab = process.env.TRIMAP_LAB_ROOT;
  const path = resolve(lab || process.cwd(), csvPath);
  if (lab || existsSync(path)) return readFileSync(path, 'utf8');
  return execFileSync('git', ['show', commit + ':' + csvPath], {
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
  });
}

type Point = { x: number; y: number; time: number; jitter: number; distance: number };
type Group = Map<string, Point>;

function distances(csv: string) {
  const [header, ...lines] = csv.trim().split(/\r?\n/);
  const columns = header.split(',');
  const groups = new Map<string, Group>();
  for (const line of lines) {
    const fields = line.split(',');
    const id = fields[columns.indexOf('case')];
    if (!/^(A1(-fast)?|A3-(70|15)-(velocity|refresh|combined))$/.test(id)) continue;
    const number = (name: string) => {
      const field = fields[columns.indexOf(name)];
      assert.ok(field?.trim() && Number.isFinite(Number(field)), id + ' ' + name);
      return Number(field);
    };
    const key = number('seed') + '/' + number('frame');
    const group = groups.get(id) ?? new Map<string, Point>();
    assert.ok(!group.has(key), 'Duplicate ' + id + ' ' + key);
    const x = number('x'),
      y = number('y');
    // Compute from coordinates, never from the simulator's error / within / summary.
    const distance = Math.hypot(x - number('predictedX'), y - number('predictedY'));
    if (id.startsWith('A1')) {
      const speed = id === 'A1' ? 200 : 400;
      assert.ok(Math.abs(distance - (speed * number('ageMs')) / 1000) < 1e-9);
    }
    group.set(key, { x, y, time: number('timeMs'), jitter: number('jitterMs'), distance });
    groups.set(id, group);
  }
  assert.equal(groups.size, 8);
  const baseline = groups.get('A3-70-combined')!;
  for (const [id, group] of groups) {
    assert.equal(group.size, 480, id);
    for (const seed of [65, 314, 2718, 2026]) {
      for (let frame = 0; frame < 120; frame++) {
        const key = seed + '/' + frame;
        const row = group.get(key);
        assert.ok(row, id + ' ' + key);
        if (id.startsWith('A3')) {
          const target = baseline.get(key)!;
          assert.deepEqual(
            [row.x, row.y, row.time, row.jitter],
            [target.x, target.y, target.time, target.jitter],
            id + ' ' + key,
          );
        }
      }
    }
  }
  return (id: string) => groups.get('A3-' + id)!;
}

function p95(group: Group) {
  const sorted = Array.from(group.values(), (row) => row.distance).sort((a, b) => a - b);
  const index = (sorted.length - 1) * 0.95;
  const lower = Math.floor(index);
  return sorted[lower] + (index - lower) * (sorted[Math.ceil(index)] - sorted[lower]);
}
function hits(group: Group, mm: number) {
  return [...group.values()].filter((row) => row.distance <= mm).length;
}

test('recompute result-a-motion-v1 from paired target and predicted coordinates', async (t) => {
  const group = distances(readMotionCSV());
  const slow = group('70-combined'),
    fast = group('15-combined');
  const threshold = researchRecords.find((r) => r.id === 'rev-cognition-threshold')!;
  const memory = researchRecords.find((r) => r.id === 'rev-cognition-memory')!;
  await t.test('Q02 · individual regressions despite lower P95', () => {
    const worse = [...slow].filter(([key, row]) => fast.get(key)!.distance > row.distance).length;
    const p = [slow, fast].map((g) => p95(g).toFixed(2));
    assert.equal(worse, 38);
    assert.deepEqual(p, ['10.02', '4.95']);
    for (const text of [observations.Q02, threshold.basis]) {
      assert.ok(text.includes(worse + ' 对'));
      assert.ok(text.includes('P95 从 ' + p[0] + ' 降至 ' + p[1]));
    }
  });
  await t.test('Q08 · prediction and refresh reverse order at 20 mm', () => {
    const counts = ['70-velocity', '70-refresh', '15-velocity', '15-refresh'].map((id) =>
      hits(group(id), 20),
    );
    assert.deepEqual(counts, [304, 260, 423, 477]);
    assert.ok(counts[0] > counts[1] && counts[2] < counts[3]);
    for (const text of [observations.Q08, memory.basis]) {
      assert.deepEqual(text.match(/\b(?:304|260|423|477)\b/g)?.map(Number), counts);
    }
  });
  await t.test('Q10 · retain original tolerance before post-hoc sensitivity analysis', () => {
    const original = [slow, fast].map((g) => hits(g, 20));
    const tighter = [slow, fast].map((g) => hits(g, 10));
    assert.deepEqual(original, [480, 480]);
    assert.deepEqual(tighter, [455, 480]);
    for (const text of [observations.Q10, threshold.basis]) {
      assert.ok(text.includes('10 毫米'));
      assert.ok(text.includes(tighter[0] + '/480') && text.includes(tighter[1] + '/480'));
    }
    assert.ok(observations.Q10.includes('事后') && threshold.change.includes('事后'));
  });
});
