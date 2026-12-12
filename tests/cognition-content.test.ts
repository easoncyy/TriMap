import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { aggregate } from '../src/content/aggregate.ts';
import { checkContent } from '../src/content/check.ts';
import type { ContentModule, Store } from '../src/lib/model.ts';
import { lightPath } from '../src/lib/optics.ts';
import cognition, { contrasts, createCognition, inquiries, methods } from '../src/content/cognition/index.ts';
import revisions, { researchRecords } from '../src/content/revisions/index.ts';

// Seed uses Next's extensionless imports. Load it via the project's tsx hook, read-only.
const { seed } = createRequire(import.meta.url)('tsx/cjs/api').require(
  '../src/lib/seed.ts',
  import.meta.url,
) as { seed: Store };
const graph = aggregate(seed, [cognition, revisions]);
const research = graph.research!;
const cards = graph.nodes.filter((n) => n.lens === 'cognition');

test('one connected cognition lens, all original nodes, positions and mirrors preserved', () => {
  assert.deepEqual(checkContent(graph).errors, []);
  assert.equal(cards.length, 30);
  assert.equal(cognition.nodes?.length, 19);
  assert.deepEqual(graph.relations.slice(0, seed.relations.length), seed.relations);
  for (const n of seed.nodes) {
    const { extension, ...original } = graph.nodes.find((x) => x.id === n.id)!;
    assert.deepEqual(original, n);
    if (n.lens === 'cognition') assert.equal(extension?.review, '待作者复核');
  }
  for (const n of cards) {
    assert.ok(
      lightPath(
        cards,
        graph.relations.filter(
          (e) => cards.some((n) => n.id === e.source) && cards.some((n) => n.id === e.target),
        ),
        'question',
        n.id,
      ),
      n.id,
    );
    assert.ok(n.extension?.sections?.some((s) => s.body.includes('AI 辅助')));
  }
  assert.equal(research.questions.filter((q) => q.nodeIds.includes('question')).length, 1);
  assert.deepEqual(cards.find((n) => n.id === 'infra-speed-question')?.extension?.questionIds, [
    'rq-cognition-q02',
  ]);
  assert.equal(cards.find((n) => n.id === 'comparison')?.extension?.nameZh, '控制变量法');
  assert.match(cards.find((n) => n.id === 'experiment')!.extension!.nameZh!, /可复现性/);
});

test('ten arguments link to actual resources, falsifiable hypotheses and explicit limits', () => {
  assert.equal(research.questions.length, 10);
  assert.equal(methods.length, 9);
  assert.deepEqual(
    inquiries.map((q) => q.code),
    Array.from({ length: 10 }, (_, i) => 'Q' + String(i + 1).padStart(2, '0')),
  );
  for (const q of inquiries) {
    const fields = [
      q.context,
      q.stakes,
      q.intuition,
      q.support,
      q.objection,
      q.controls,
      q.protocol,
      q.judgment,
      q.open,
    ];
    assert.ok(fields.every((s) => s.trim().length > 12));
    const size = fields.join('').match(/\p{Script=Han}/gu)!.length;
    assert.ok(size >= 500 && size <= 1000, q.code + ' ' + size);
    assert.ok(Object.keys(q.labs).length);
    const item = research.questions.find((r) => r.question.startsWith(q.code))!;
    assert.deepEqual(
      item.nodeIds.map((id) => graph.nodes.find((n) => n.id === id)?.lens),
      ['cognition', 'domain', 'ecology'],
    );
    for (const target of item.nodeIds.slice(1)) {
      assert.ok(
        graph.relations.some((e) => e.source === item.nodeIds[0] && e.target === target && e.reason.trim()),
      );
    }
    const claims = research.claims.filter((c) => item.claimIds.includes(c.id));
    assert.ok(claims.some((c) => c.type === '待验证假设' && !c.evidenceIds.length));
    const analysis = claims.find((c) => c.statement === q.judgment)!;
    assert.ok(
      research.evidence.some((e) => analysis.evidenceIds.includes(e.id) && e.type === '文献' && e.locator),
    );
  }
  assert.ok(research.references.every((r) => r.reading !== '全文已阅读'));
  assert.ok(
    [...research.claims, ...research.evidence, ...research.history].every((r) => r.review === '待作者复核'),
  );
});

test('six contrasts expose all criteria to the pair reader and make reversal conditions explicit', () => {
  assert.equal(contrasts.length, 6);
  assert.equal(research.comparisons.length, 6);
  for (const c of contrasts) {
    const pair = research.comparisons.find((r) => r.title === c.title)!;
    assert.equal(pair.nodeIds.length, 2);
    assert.equal(new Set(pair.criteria.map((s) => s.split('｜')[0])).size, 11);
    assert.ok(pair.criteria.every((s) => s.split('｜')[1].length > 12));
    assert.ok(pair.criteria.at(-1)?.includes(c.reconsider));
    assert.ok(research.claims.some((r) => pair.claimIds.includes(r.id) && r.statement.includes(c.choice)));
  }
});

test('all research history fields survive projection without fabricating publication history', () => {
  assert.deepEqual(graph.revisions, seed.revisions);
  assert.equal(research.history.length, researchRecords.length);
  for (const entry of researchRecords) {
    const r = research.history.find((x) => x.id === entry.id)!;
    assert.ok(r.evidenceIds.length && entry.experimentIds.length && r.nodeIds.length);
    const content = JSON.stringify([r, ...research.evidence.filter((e) => r.evidenceIds.includes(e.id))]);
    for (const value of Object.values(entry).flat()) assert.ok(content.includes(value), value);
  }
});

const root = process.env.TRIMAP_LAB_ROOT || process.cwd();
const refRoot = process.env.TRIMAP_REFERENCES_ROOT || process.cwd();
async function loadModule(dir: string, name: string): Promise<ContentModule> {
  return (await import(pathToFileURL(resolve(dir, 'src/content', name, 'index.ts')).href)).default;
}

test('bind only registered lab and reference IDs, never promote unlinked verification', async () => {
  const lab = await loadModule(root, 'experiments');
  const refs = await loadModule(refRoot, 'references');
  const linked = createCognition({ experiments: lab.experiments, references: refs.references });
  const joint = aggregate(seed, [refs, lab, linked, revisions]);
  assert.deepEqual(checkContent(joint).errors, []);
  assert.equal(linked.references!.filter((r) => refs.references?.some((x) => x.id === r.id)).length, 0);
  const results = lab.experiments?.flatMap((e) => e.results) ?? [];
  const verified = linked.evidence!.filter((e) => e.verification !== '未验证');
  if (!results.some((r) => r.id === 'result-a-motion-v1')) {
    assert.equal(verified.length, 0);
    assert.ok(!process.env.TRIMAP_LAB_ROOT, '指定了实验室却未找到已核对的 A 结果');
    return;
  }
  assert.equal(verified.length, 4);
  assert.ok(verified.every((e) => e.verification === '模拟已验证' && e.resultId === 'result-a-motion-v1'));
  for (const q of inquiries) {
    const ext = linked.extensions!.find((e) => e.extension.aliases?.includes(q.code))!.extension;
    assert.deepEqual(
      ext.experimentIds,
      Object.keys(q.labs).map((k) => 'exp-' + k.toLowerCase()),
    );
  }
  for (const entry of researchRecords) {
    for (const id of entry.experimentIds) assert.ok(lab.experiments?.some((e) => e.id === id));
  }
  const rows = readFileSync(resolve(root, 'public/experiments/a/raw.csv'), 'utf8').trim().split(/\r?\n/);
  const headers = rows.shift()!.split(',');
  const groups = new Map<string, Map<string, number>>();
  for (const row of rows) {
    const data = row.split(',');
    const get = (column: string) => data[headers.indexOf(column)];
    const id = get('case'),
      key = get('seed') + '/' + get('frame');
    const group = groups.get(id) ?? new Map<string, number>();
    assert.ok(!group.has(key));
    group.set(key, Number(get('error')));
    groups.set(id, group);
    if (id.startsWith('A1')) assert.ok(Math.abs(Number(get('error')) - Number(get('theory'))) < 1e-9);
  }
  const hits = (id: string, limit = 20) =>
    [...groups.get('A3-' + id)!.values()].filter((x) => x <= limit).length;
  assert.deepEqual(
    ['70-velocity', '70-refresh', '15-velocity', '15-refresh'].map((id) => hits(id)),
    [304, 260, 423, 477],
  );
  const slow = groups.get('A3-70-combined')!,
    fast = groups.get('A3-15-combined')!;
  assert.equal(slow.size, 480);
  assert.deepEqual(new Set(slow.keys()), new Set(fast.keys()));
  assert.equal([...slow].filter(([key, error]) => fast.get(key)! > error).length, 38);
  assert.deepEqual(
    [hits('70-combined'), hits('15-combined'), hits('70-combined', 10), hits('15-combined', 10)],
    [480, 480, 455, 480],
  );
  const quantiles = [slow, fast].map((group) => {
    const v = [...group.values()].sort((a, b) => a - b);
    const p = 0.95 * (v.length - 1),
      lo = Math.floor(p);
    return (v[lo] + (p - lo) * (v[lo + 1] - v[lo])).toFixed(2);
  });
  assert.deepEqual(quantiles, ['10.02', '4.95']);
});
