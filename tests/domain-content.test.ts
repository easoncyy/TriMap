import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tsImport } from 'tsx/esm/api';
import type { Store } from '../src/lib/model.ts';
import { checkContent } from '../src/content/check.ts';
import { aggregate } from '../src/content/aggregate.ts';
import domain, {
  createDomainModule,
  shared,
  diagrams,
  geometryExample,
  timingExample,
} from '../src/content/domain/index.ts';
import { cards, domainIds, isDomain } from '../src/content/domain/cards.ts';
import { sources } from '../src/content/domain/sources.ts';

const { seed }: { seed: Store } = await tsImport('../src/lib/seed.ts', import.meta.url);
const graph = aggregate(seed, [domain]);
const domainNodes = graph.nodes.filter((n) => n.lens === 'domain');

test('all prior records survive augmentation and every domain card is registered once', () => {
  assert.deepEqual(checkContent(graph).errors, []);
  for (const n of seed.nodes) {
    const { extension, ...original } = graph.nodes.find((m) => n.id === m.id)!;
    assert.deepEqual(original, n);
    assert.equal(!!extension, n.lens === 'domain');
  }
  assert.deepEqual(graph.relations.slice(0, seed.relations.length), seed.relations);
  assert.equal(domainNodes.length, 50);
  assert.equal(domain.nodes.length, 11);
  assert.ok(domain.nodes.every((n) => n.id.startsWith('node-domain-') && n.status === '待核实'));
  assert.deepEqual(new Set(domainNodes.map((n) => n.id)), new Set(domainIds));
});

test('cards have complete teaching content, research questions and conservative evidence levels', () => {
  let deep = 0;
  for (const id of domainIds) {
    const c = cards[id];
    const x = domainNodes.find((n) => n.id === id)!.extension!;
    const prose = [
      c.summary,
      c.definition,
      c.why,
      c.io,
      c.principle,
      c.methods,
      c.use,
      c.failure,
      c.limits,
      c.evaluation,
      c.question,
    ];
    const length = prose.join('').length;
    assert.ok(
      prose.every((line) => line.trim().length > 8),
      id,
    );
    assert.ok(length >= 200, id);
    if (length >= 500) deep++;
    assert.match(x.nameEn!, /[A-Za-z]+/);
    assert.equal(x.review, '待作者复核');
    assert.ok(x.minutes && x.difficulty && x.inputs?.length && x.outputs?.length && x.limitations?.length);
    assert.ok(x.referenceIds?.length && x.nextIds?.length, id);
    assert.ok(
      x.sections!.every((s) => s.body.trim() && !/框架样例|待补充|TODO/.test(s.body)),
      id,
    );
    assert.equal(domain.questions.find((q) => q.id === x.questionIds![0])?.question, c.question);
    assert.ok(c.refs.every((key) => sources[key].locator && new URL(sources[key].url).protocol === 'https:'));
    assert.match(c.question, /？$/);
    const visible = [
      x.principle,
      ...x.applications!,
      ...x.limitations!,
      ...x.sections!.map((s) => s.body),
      domainNodes.find((n) => n.id === id)!.summary,
    ].join('\n');
    for (const line of prose.slice(0, -1)) assert.ok(visible.includes(line), id + ' ' + line);
  }
  assert.ok(deep >= 15);
  assert.ok(
    domain.evidence.every((e) => e.verification === '未验证' && !e.resultId && e.review === '待作者复核'),
  );
  assert.ok(domain.claims.every((c) => c.review === '待作者复核'));
  assert.ok(domain.references.every((r) => r.reading !== '全文已阅读'));
});

test('shared citations are linked by ID only after registration, with no duplicate entities', () => {
  const ids = Object.values(shared).map((r) => r.id);
  const linked = createDomainModule(Object.values(shared));
  const used = new Set(linked.extensions.flatMap((row) => row.extension.referenceIds!));
  assert.equal(ids.length, new Set(ids).size);
  assert.ok(ids.every((id) => used.has(id) && !linked.references.some((r) => r.id === id)));
  assert.deepEqual(linked.references, domain.references);
  // An unversioned preprint and its pinned revision still identify the same paper.
  const urls = Object.values(sources).map((r) => r.url.replace(/(arxiv\.org\/abs\/\d+\.\d+)v\d+$/, '$1'));
  assert.equal(new Set(urls).size, urls.length);
  assert.ok(
    domainIds.every((id) =>
      cards[id].refs.every((key) => {
        const { url, id: refId } = sources[key];
        const x = domain.extensions.find((row) => row.nodeId === id)!.extension;
        return x.referenceIds!.includes(refId) || x.sections!.some((s) => s.body.includes(url));
      }),
    ),
  );
});

test('real mirrors connect task to every domain node and every reading suggestion', () => {
  const pair = (a: string, b: string) => [a, b].sort().join('|');
  const pairs = new Set(seed.relations.map((r) => pair(r.source, r.target)));
  assert.equal(new Set(domain.relations.map((r) => r.label)).size, 9);
  for (const r of domain.relations) {
    assert.ok(isDomain(r.source) && r.reason.length >= 20 && /[。？]$/.test(r.reason), r.id);
    const key = pair(r.source, r.target);
    assert.ok(!pairs.has(key), r.id);
    pairs.add(key);
  }
  const reached = new Set(['task']);
  for (const from of reached) {
    for (const to of domainIds) if (pairs.has(pair(from, to))) reached.add(to);
  }
  assert.deepEqual(reached, new Set(domainIds));
  for (const { nodeId, extension } of domain.extensions) {
    for (const to of [...extension.nextIds!, ...extension.prerequisiteIds!]) {
      assert.ok(pairs.has(pair(nodeId, to)), nodeId + ' / ' + to);
    }
  }
});

test('diagram arrows resolve to stages and course cards', () => {
  for (const d of diagrams) {
    const ids = new Set(d.steps.map((s) => s.id));
    assert.equal(ids.size, d.steps.length);
    assert.ok(isDomain(d.anchor) && d.alt && d.steps.every((s) => isDomain(s.nodeId)));
    const table = domain.extensions
      .find((row) => row.nodeId === d.anchor)!
      .extension.sections!.find((s) => s.heading === d.title)!;
    const rows = table.body.split('\n');
    assert.equal(rows.length, d.arrows.length + 1);
    assert.ok(rows.every((row) => row.split('|').length === 3));
    assert.ok(d.arrows.every(([a, b, note]) => ids.has(a) && ids.has(b) && a !== b && note));
    const reached = new Set(d.arrows.map(([a]) => a).filter((a) => !d.arrows.some(([, b]) => a === b)));
    if (!reached.size) reached.add(d.steps[0].id);
    for (const step of reached) for (const [a, b] of d.arrows) if (a === step) reached.add(b);
    assert.deepEqual(reached, ids);
  }
});

test('check the projection, cropping and first-order approximation against exact reprojection', () => {
  const { fxPx: f, offsetPx: u, zM: z, deltaUPx: du, deltaZM: dz, cropPx: crop } = geometryExample;
  const x = (offset: number, depth: number) => (1000 * offset * depth) / f;
  const dx = x(du, z) + x(u, dz);
  assert.equal(x(u, z), 50);
  assert.equal(x(u, z) - x(u - crop, z), 20);
  assert.ok(cards['node-domain-camera-calibration'].use.includes(x(u, z) + ' mm'));
  assert.ok(cards['node-domain-frame-transform'].use.includes(dx.toFixed(2) + ' mm'));
  assert.ok(Math.abs(x(u + du, z + dz) - x(u, z) - dx - x(du, dz)) < 1e-10);
});

test('chunk horizon, replanning interval and uncovered time use independent step counts', () => {
  const { periodMs, horizon, prefix, remaining, arrivalMs } = timingExample;
  for (const steps of [horizon, prefix]) {
    assert.ok(cards['node-domain-action-chunking'].use.includes(steps * periodMs + ' ms'));
  }
  const gap = Math.max(0, arrivalMs - remaining * periodMs);
  assert.ok(cards['infra-async'].use.includes(gap + ' ms'));
  assert.ok(cards['infra-e2e'].use.includes(0.1 * 80 + ' mm'));
});
