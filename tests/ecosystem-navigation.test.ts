import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tsImport } from 'tsx/esm/api';
import type { Graph } from '../src/lib/model.ts';
import { getEcosystemNavigation, getPaperCards, ecosystemLinks } from '../src/content/ecosystem/index.ts';
import { referenceRegistry } from '../src/content/references/index.ts';
import { resolveMap } from '../src/lib/map-link.ts';
import { emptyExploration } from '../src/lib/exploration.ts';

// registry 的 Next 入口使用无扩展名 import。用仓库已有的 tsx 读取真实课程聚合结果。
const { courseSeed }: { courseSeed: Graph } = await tsImport('../src/content/registry.ts', import.meta.url);
const view = getEcosystemNavigation(courseSeed);

test('eight cards join published nodes, paper, implementation, question, result and locator', () => {
  const cards = getPaperCards(referenceRegistry);
  assert.equal(view.papers.length, 8);
  for (const p of view.papers) {
    const card = cards.find((c) => c.key === p.key)!;
    const node = courseSeed.nodes.find((n) => n.id === p.node.id)!;
    assert.equal(node.lens, 'ecology');
    assert.equal(p.node.id, card.nodeId);
    assert.equal(p.locator, card.locator);
    const catalog = courseSeed.research!;
    assert.equal(catalog.references.find((r) => r.id === p.paper.id)?.url, card.url);
    assert.equal(catalog.references.find((r) => r.id === p.code.id)?.url, card.codeUrl);
    for (const r of card.related) assert.ok(node.extension?.referenceIds?.includes('ref-' + r));
    const evidence = catalog.evidence.find((e) => e.id === p.evidence.id)!;
    assert.ok(evidence.detail.includes(card.conditions) && evidence.detail.includes(card.result));
    assert.equal(evidence.locator, card.locator);
    assert.equal(catalog.questions.find((q) => q.id === p.question.id)?.question, card.question);
  }
});

test('all dates and ten substantive links resolve through actual course navigation', () => {
  assert.equal(view.events.length, 25);
  assert.equal(view.links.length, 13);
  assert.equal(new Set(view.events.map((t) => t.node.id)).size, 24);
  const visit = (focus: string, edge = '') =>
    resolveMap(
      new URLSearchParams({ atlas: 'g65', lens: 'ecology', focus, edge, all: '1' }),
      emptyExploration(),
      courseSeed.nodes,
      courseSeed.relations,
    );
  for (const t of view.events) {
    assert.equal(visit(t.node.id).state.focus, t.node.id);
    assert.ok(t.references.length);
    for (const r of t.references) assert.ok(courseSeed.research?.references.some((ref) => ref.id === r.id));
  }
  assert.equal(view.links.filter((l) => l.relation).length, 10);
  for (const l of view.links) {
    assert.equal(view.events.find((t) => t.id === l.source)?.node.id, l.from.id);
    assert.equal(view.events.find((t) => t.id === l.target)?.node.id, l.to.id);
    if (l.type === '时间先后') {
      assert.equal(l.relation, undefined);
      continue;
    }
    assert.ok(l.relation);
    const edge = courseSeed.relations.find((e) => e.id === l.relation?.id)!;
    assert.deepEqual([edge.source, edge.target], [l.to.id, l.from.id]);
    assert.equal(visit(edge.source, edge.id).edge, l.relation.id);
  }
});

test('reader projection adds resolvable citations to all ecosystem mirrors without changing publication', () => {
  const before = structuredClone(courseSeed);
  const { studyGraph } = getEcosystemNavigation(courseSeed);
  for (const l of ecosystemLinks) {
    const edge = studyGraph.relations.find((e) => e.id === l.id)!;
    assert.deepEqual(edge.referenceIds, l.referenceIds);
    assert.ok(edge.referenceIds.every((id) => courseSeed.research!.references.some((r) => r.id === id)));
  }
  assert.deepEqual(courseSeed, before);
});

test('old graphs, changed sources, detached claims and redirected mirrors cannot advertise stale navigation', () => {
  const old = getEcosystemNavigation({ nodes: courseSeed.nodes, relations: courseSeed.relations });
  assert.deepEqual([old.papers, old.events, old.links], [[], [], []]);
  const modified = structuredClone(courseSeed);
  const catalog = modified.research!;
  catalog.references.find((r) => r.id === 'ref-openvla')!.url = 'https://arxiv.org/abs/2406.09246v1';
  catalog.claims.find((c) => c.id === 'claim-ecosystem-act')!.evidenceIds = [];
  const edge = modified.relations.find((e) => e.id === 'rel-ecosystem-dino-to-detr')!;
  edge.target = 'libero';
  const next = getEcosystemNavigation(modified);
  assert.ok(!next.papers.some((p) => ['openvla', 'act'].includes(p.key)));
  assert.ok(!next.events.some((t) => t.node.id === 'node-ecosystem-openvla'));
  assert.ok(!next.links.some((l) => l.relation?.id === edge.id || l.referenceIds.includes('ref-openvla')));
  assert.equal(next.studyGraph.relations.find((e) => e.id === edge.id)?.referenceIds, undefined);
});
