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

// Independent of card.refs: a swapped citation can still pass global ID and coverage checks.
const expectedCards: Record<string, string[]> = {
  'ref-embodiedrag': ['app-scene-rag'],
  'ref-detr': ['vision', 'vision-object-detection'],
  'ref-coco': ['vision-object-detection'],
  'ref-clip': ['vision-open-vocabulary', 'node-domain-vlm'],
  'ref-grounding-dino': ['vision-open-vocabulary', 'app-open-vocabulary', 'node-domain-vlm'],
  'ref-sam': ['vision-instance-segmentation', 'vision-foundation-models'],
  'ref-dinov2': ['vision-foundation-models'],
  'ref-open3d': ['vision-point-cloud-processing', 'vision-3d-reconstruction'],
  'ref-foundationpose': ['vision-object-pose-6d', 'vision-visual-servoing'],
  'ref-openvla': ['vision-vla'],
  'ref-libero-guide': [
    'vision-vla',
    'vision-visuomotor-policy',
    'node-domain-action-chunking',
    'infra-benchmark',
  ],
  'ref-diffusion': ['vision-visuomotor-policy', 'node-domain-action-chunking'],
  'ref-act': ['node-domain-action-chunking', 'infra-async'],
  'ref-droid': ['app-data-coverage'],
  'ref-cognition-mask': ['vision', 'node-domain-semantic-segmentation', 'vision-instance-segmentation'],
  'ref-cognition-ok': ['task', 'node-domain-embodied-intelligence', 'app-open-vocabulary'],
  'ref-cognition-retry': [
    'feedback',
    'vision-visual-feedback',
    'node-domain-world-model',
    'vision-failure-detection',
    'vision-action-correction',
  ],
  'ref-cognition-async': ['feedback', 'infra-stack', 'infra-e2e', 'infra-async'],
  'ref-cognition-aha': ['vision-failure-detection'],
};

test('each shared source belongs to exactly the intended cards, including after catalog binding', async () => {
  const citations = Object.values(shared);
  assert.deepEqual(new Set(Object.keys(expectedCards)), new Set(citations.map((r) => r.id)));
  // Before integration, optionally read a real catalog from a separate checkout without editing it.
  const registry = process.env.TRIMAP_DOMAIN_REGISTRY ?? '../src/content/registry.ts';
  const { courseSeed }: { courseSeed: Store } = await tsImport(registry, import.meta.url);
  const catalog = courseSeed.research!.references;
  const external = catalog.filter((r) => Object.hasOwn(expectedCards, r.id));
  const checkCatalog = !!process.env.TRIMAP_DOMAIN_REGISTRY || external.length > 0;
  if (checkCatalog) {
    assert.equal(external.length, 19);
    for (const citation of citations) {
      const actual = external.find((r) => r.id === citation.id);
      assert.ok(actual, citation.id);
      const published = courseSeed.nodes
        .filter((n) => n.lens === 'domain' && n.extension?.referenceIds?.includes(citation.id))
        .map((n) => n.id);
      assert.deepEqual(published.sort(), [...expectedCards[citation.id]].sort(), 'courseSeed ' + citation.id);
      // Cognition cites two unversioned landing pages. Keep the reviewed revision in the locator.
      if (actual.url !== citation.url) {
        assert.ok(['ref-cognition-aha', 'ref-cognition-mask'].includes(citation.id));
        const version = citation.url.match(/v[0-9]+$/)![0];
        assert.equal(actual.url + version, citation.url);
        assert.ok(citation.locator.includes(version));
      }
    }
  }
  const linked = createDomainModule(checkCatalog ? external : citations);
  for (const { id, title, locator } of citations) {
    const owners = linked.extensions.filter((row) => row.extension.referenceIds!.includes(id));
    assert.deepEqual(owners.map((row) => row.nodeId).sort(), [...expectedCards[id]].sort(), id);
    for (const { extension, nodeId } of owners) {
      assert.equal(extension.referenceIds!.filter((key) => key === id).length, 1);
      const text = extension.sections!.find((s) => s.heading === '来源与定位')!.body;
      assert.ok(text.split('\n').includes(title + ' · ' + locator), nodeId + ' / ' + id);
      assert.doesNotMatch(text, /https?:/);
    }
  }
});

test('reader can select one current summary for entry cards and diagram anchors without mutating seed', () => {
  for (const id of new Set(['task', 'vision', 'feedback', ...diagrams.map((d) => d.anchor)])) {
    assert.ok(isDomain(id));
    const node = domainNodes.find((n) => n.id === id)!;
    const x = node.extension!;
    const blurb = x.sections!.filter((s) => s.heading === '一句话理解');
    assert.equal(blurb.length, id.startsWith('node-domain-') ? 0 : 1);
    assert.equal(blurb[0]?.body ?? node.summary, cards[id].summary);
    assert.equal(x.principle, cards[id].principle);
    assert.deepEqual(x.applications, [cards[id].use]);
    assert.deepEqual(x.limitations, [cards[id].limits]);
    assert.equal(x.review, '待作者复核');
  }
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
    const sections = domain.extensions.find((row) => row.nodeId === d.anchor)!.extension.sections!;
    const index = sections.findIndex((s) => s.heading === d.title);
    assert.ok(index > 0, d.title);
    assert.deepEqual(sections[index - 1], { heading: '读图提示', body: d.alt });
    const labels = new Map(d.steps.map((s) => [s.id, s.label]));
    const rows = sections[index].body.split('\n').map((row) => row.split('|'));
    assert.deepEqual(rows, [
      ['起点', '条件或传递量', '去向'],
      ...d.arrows.map(([a, b, note]) => [labels.get(a), note, labels.get(b)]),
    ]);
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
