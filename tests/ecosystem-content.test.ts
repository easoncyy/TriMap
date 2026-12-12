import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { aggregate } from '../src/content/aggregate.ts';
import { checkContent } from '../src/content/check.ts';
import type { Store } from '../src/lib/model.ts';
import ecosystem, {
  ecosystemLinks,
  getPaperCards,
  paperLinks,
  timeline,
  timelineLinks,
  laboratoryLinks,
  withLaboratory,
} from '../src/content/ecosystem/index.ts';
import registry, { getReference, referenceRegistry, reuseReferences } from '../src/content/references/index.ts';

const cards = getPaperCards(referenceRegistry);
const tracked = new Set(ecosystem.extensions.map((e) => e.nodeId));
const baseline = JSON.parse(readFileSync(new URL('../src/content/baseline.json', import.meta.url), 'utf8')) as {
  nodes: string[];
  relations: Record<string, string>;
};
function unique(values: string[]) {
  assert.equal(values.length, new Set(values).size);
}

test('public IDs are unique, versioned, scoped and consumable by the strict catalog', () => {
  unique(referenceRegistry.map((r) => r.id));
  unique(referenceRegistry.map((r) => r.url));
  unique(referenceRegistry.flatMap((r) => (r.arxivId ? [r.arxivId] : [])));
  unique(referenceRegistry.flatMap((r) => (r.doi ? [r.doi.toLowerCase()] : [])));
  assert.deepEqual(
    registry.references.map((r) => r.id),
    referenceRegistry.map((r) => r.id),
  );
  const used = new Set(ecosystem.extensions.flatMap((e) => e.extension.referenceIds ?? []));
  for (const r of referenceRegistry) {
    assert.ok(used.has(r.id), r.id);
    assert.match(r.id, /^ref-[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.equal(new URL(r.url).protocol, 'https:');
    assert.ok(r.locator && r.supportedClaims.length && r.scope && r.limitations && r.authors.length);
    assert.match(r.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    if (r.sourceType === 'paper') assert.equal(r.url, 'https://arxiv.org/abs/' + r.arxivId + r.version);
  }
  assert.throws(() => getReference('ref-invalid'));
  const generated = execFileSync(
    process.execPath,
    ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', 'src/content/references/legacy.ts'],
    { encoding: 'utf8' },
  );
  assert.equal(readFileSync(new URL('../src/content/ecosystem/legacy.ts', import.meta.url), 'utf8'), generated);
});

test('legacy IDs receive extensions only and graph validation resolves all claims and endpoints', () => {
  // Full real seed is checked by content:validate. Here use the immutable list of IDs for isolation.
  const base: Store = {
    nodes: baseline.nodes.map((id) => ({
      id,
      title: id,
      lens: tracked.has(id) ? 'ecology' : 'domain',
      kind: '测试',
      summary: '摘要',
      body: '原始正文',
      status: '待核实',
      sources: [],
      x: 0,
      y: 0,
    })),
    relations: [],
    draft: null,
    feedback: [],
    revisions: [],
  };
  const graph = aggregate(base, [registry, ecosystem]);
  assert.deepEqual(checkContent(graph).errors, []);
  assert.ok(tracked.size >= 28 && tracked.size <= 35);
  assert.equal(tracked.size, ecosystem.extensions.length);
  for (const n of ecosystem.nodes) {
    assert.match(n.id, /^node-ecosystem-/);
    assert.equal(n.lens, 'ecology');
    assert.equal(n.status, '待核实');
    assert.ok(!baseline.nodes.includes(n.id));
    assert.ok(n.sources.length > 0);
    assert.deepEqual(
      n.sources,
      graph.nodes.find((g) => g.id === n.id)!.extension!.referenceIds!.map((id) => getReference(id).url),
    );
  }
  for (const n of graph.nodes.filter((n) => tracked.has(n.id))) {
    assert.equal(n.extension?.review, '待作者复核');
    assert.ok(n.extension?.sections?.length && n.extension.limitations?.length);
  }
  unique([...Object.values(baseline.relations), ...ecosystemLinks.map((l) => l.source + '>' + l.target)]);
  const reached = new Set(['infra']);
  for (let i = 0; i < tracked.size; i++) {
    for (const l of ecosystemLinks) {
      assert.ok(tracked.has(l.source));
      if (!tracked.has(l.target)) continue;
      if (reached.has(l.source)) reached.add(l.target);
      if (reached.has(l.target)) reached.add(l.source);
    }
  }
  assert.deepEqual(reached, tracked);
});

test('paper claims have a locator, conditions and code, without claiming replication or full reading', () => {
  assert.ok(cards.length >= 8);
  unique(cards.map((p) => p.referenceId));
  assert.throws(() => getPaperCards(referenceRegistry.filter((r) => r.id !== 'ref-act-code')));
  for (const p of cards) {
    assert.ok(p.authors.length && p.year && p.venue && p.title && p.publicationUrl);
    assert.ok(p.background && p.problem && p.principle && p.innovation && p.conditions && p.result);
    assert.ok(p.limitations && p.tabletop && p.connections && p.question && p.readingScope);
    assert.match(p.locator, /图|表/);
    assert.equal(getReference(p.referenceId).reviewLevel, '正文选读');
    assert.equal(getReference(p.codeId).sourceType, 'repository');
    assert.ok(p.pdfUrl.endsWith(p.version));
    assert.ok(paperLinks.some((l) => l.source === p.referenceId && l.target === p.nodeId));
    const claim = ecosystem.claims.find((c) => c.statement === p.result)!;
    const ev = ecosystem.evidence.find((e) => claim.evidenceIds.includes(e.id))!;
    assert.equal(ev.verification, '未验证');
    assert.ok(ev.detail.includes(p.conditions) && ev.referenceIds.includes(p.referenceId));
    assert.equal(ev.locator, p.locator);
  }
  assert.ok(registry.references.every((r) => ['来源已核对', '摘要已阅读'].includes(r.reading)));
});

test('timeline separates chronological proximity from inheritance and cites both ends', () => {
  unique(timeline.map((t) => t.id));
  assert.deepEqual(
    timeline.map((t) => t.date),
    timeline.map((t) => t.date).sort(),
  );
  for (const t of timeline) {
    assert.ok(tracked.has(t.nodeId));
    const source = getReference(t.referenceIds[0]);
    assert.equal(source.year, Number(t.date.slice(0, 4)));
    assert.ok(t.dateLocator.includes('Submission history'));
  }
  for (const l of timelineLinks) {
    const start = timeline.find((t) => t.id === l.source)!;
    const end = timeline.find((t) => t.id === l.target)!;
    assert.ok(start.date < end.date && l.basis);
    assert.deepEqual(l.referenceIds, [...start.referenceIds, ...end.referenceIds]);
  }
  assert.equal(
    timelineLinks.find((l) => l.source.startsWith('time-openvla-') && l.target.startsWith('time-pi0-'))?.type,
    '时间先后',
  );
  for (const l of [...timelineLinks, ...ecosystemLinks, ...laboratoryLinks]) {
    assert.ok(l.referenceIds.length);
    l.referenceIds.forEach(getReference);
  }
});

test('Lab integration is opt-in and does not introduce dangling IDs or mutate standalone content', () => {
  const enabled = withLaboratory([{ id: 'exp-a' }]).extensions!;
  assert.deepEqual(enabled.find((e) => e.nodeId === 'node-ecosystem-openvla')!.extension.experimentIds, ['exp-a']);
  assert.ok(enabled.every((e) => !e.extension.experimentIds?.some((id) => id !== 'exp-a')));
  assert.ok(ecosystem.extensions.every((e) => !e.extension.experimentIds));
  for (const l of laboratoryLinks) assert.ok(tracked.has(l.source));
});
test('explicit aliases reuse the shared paper without rewriting a different version or the input', () => {
  const old = 'ref-domain-embodiedrag',
    id = 'ref-embodiedrag';
  const ref = {
    ...registry.references.find((r) => r.id === id)!,
    id: old,
    url: 'https://arxiv.org/abs/2410.23968',
  };
  const part = {
    references: [ref],
    extensions: [
      {
        nodeId: 'app-embodiedrag',
        extension: {
          review: '待作者复核' as const,
          referenceIds: [old, id],
          sections: [{ heading: '出处', body: '核对版本', referenceIds: [old] }],
        },
      },
    ],
    evidence: [{ ...ecosystem.evidence[0], referenceIds: [old] }],
  };
  const merged = reuseReferences(part, { [old]: id });
  assert.deepEqual(merged.references, []);
  assert.deepEqual(merged.extensions![0].extension.referenceIds, [id]);
  assert.deepEqual(merged.extensions![0].extension.sections![0].referenceIds, [id]);
  assert.deepEqual(merged.evidence![0].referenceIds, [id]);
  assert.deepEqual(part.evidence[0].referenceIds, [old]);
  assert.throws(
    () => reuseReferences({ references: [{ ...ref, url: ref.url + 'v2' }] }, { [old]: id }),
    /版本冲突/,
  );
});
