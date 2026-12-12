import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate } from '../src/content/aggregate.ts';
import { checkContent } from '../src/content/check.ts';
import { prepareDraft } from '../src/content/migration.ts';
import { publishDraft, restoreDraft, saveDraft } from '../src/content/publication.ts';
import { mapLink, resolveMap, targetAtlas } from '../src/lib/map-link.ts';
import { emptyExploration } from '../src/lib/exploration.ts';
import type { Store } from '../src/lib/model.ts';
import { example } from '../docs/trimap-v2/example.ts';

const base: Store = {
  nodes: ['task', 'vision', 'feedback'].map((id) => ({
    id,
    title: id,
    kind: '测试',
    body: '旧正文',
    summary: id,
    lens: 'domain',
    status: '待核实',
    sources: [],
    x: 0,
    y: 0,
  })),
  relations: [{ id: 'r1', source: 'vision', target: 'task', label: '测试', reason: '测试' }],
  draft: null,
  feedback: [],
  revisions: [],
};
const sample = () => aggregate(base, [example]);

test('example composes without mutating the legacy graph and reports quality separately', () => {
  const graph = sample();
  const report = checkContent(graph);
  assert.deepEqual(report.errors, []);
  assert.equal(report.coverage.sourced, 1);
  assert.ok(report.warnings.some((s) => s.includes('孤立')));
  assert.equal(base.nodes[0].extension, undefined);
  assert.throws(() => aggregate(base, [example, example]), /重复/);
  assert.throws(
    () => aggregate(base, [{ extensions: [{ nodeId: 'absent', extension: { review: '待作者复核' } }] }]),
    /不存在/,
  );
});

test('bad references, evidence, paths and IDs are blockers', () => {
  const g = sample(),
    r = g.research!;
  r.evidence[0].verification = '真实设备已验证';
  r.experiments[0].state = 'completed';
  r.journeys[0].steps[1].nodeId = 'missing';
  r.references.push(r.references[0]);
  g.nodes[0].extension!.experimentIds = ['absent'];
  g.nodes[0].extension!.referenceIds = ['missing-ref'];
  const errors = checkContent(g).errors.join(' ');
  for (const key of ['验证状态', '实验状态', '路径关系', '重复 ID', 'absent', 'missing-ref'])
    assert.ok(errors.includes(key), key);
  assert.ok(checkContent({ ...g, relations: [{ ...g.relations[0], target: 'missing' }] }).errors.length);
  assert.ok(checkContent({ ...g, nodes: [...g.nodes, g.nodes[0]] }).errors.length);
  assert.ok(
    checkContent({
      ...sample(),
      nodes: [{ ...base.nodes[0], extension: { review: '已核实' as never } }, ...base.nodes.slice(1)],
    }).errors.length,
  );
});

test('offline migration preserves edits, rejects conflicts and never overwrites drafts', () => {
  const edits = structuredClone(base);
  edits.nodes[0].body = '已修改';
  const candidate = prepareDraft(edits, sample());
  assert.equal(candidate.nodes[0].body, '已修改');
  assert.equal(edits.nodes[0].extension, undefined);
  assert.deepEqual(prepareDraft(candidate, sample()), candidate);
  assert.throws(() => prepareDraft({ ...edits, draft: candidate }, sample()), /已有草稿/);
  assert.throws(
    () =>
      prepareDraft(
        { ...edits, nodes: edits.nodes.map((n) => ({ ...n, title: 'Different topic' })) },
        sample(),
      ),
    /人工核对/,
  );
  candidate.research!.references[0].title = '本地修改';
  assert.throws(() => prepareDraft(candidate, sample()), /冲突/);
});

test('old and new publications round-trip with their own catalogue', () => {
  const store = structuredClone(base);
  saveDraft(store, sample());
  saveDraft(store, { nodes: store.draft!.nodes, relations: store.relations });
  publishDraft(store, 'test');
  assert.deepEqual(store.research, sample().research);
  restoreDraft(store, store.revisions[0].id);
  assert.equal(store.draft?.research, undefined);
  publishDraft(store, 'restore');
  assert.deepEqual(store.nodes, base.nodes);
  assert.equal(store.research, undefined);
  assert.deepEqual(store.revisions[0].research, sample().research);
});

test('links preserve active public navigation, isolate private state and handle stale IDs', () => {
  const params = new URLSearchParams(
    'lens=domain&focus=vision&root=task&edge=r1&mode=refraction&all=1&journey=j&step=s&token=x',
  );
  assert.equal(targetAtlas(params), 'g65');
  const { state, edge, all } = resolveMap(params, emptyExploration(), base.nodes, base.relations);
  assert.equal(state.focus, 'vision');
  assert.equal(state.prismMode, 'refraction');
  const url = new URL(
    mapLink('https://example.org/?' + params, {
      atlas: 'g65',
      lens: state.lens,
      root: 'task',
      focus: state.focus,
      mode: state.prismMode,
      edge,
      all,
    }),
  );
  assert.equal(url.pathname, '/map/');
  params.delete('token');
  params.set('atlas', 'g65');
  assert.deepEqual(Object.fromEntries(url.searchParams), Object.fromEntries(params));
  const old = new URLSearchParams('atlas=official&focus=missing&lens=bogus&root=missing&edge=missing');
  assert.equal(targetAtlas(old), 'official');
  const fallback = resolveMap(old, state, base.nodes, base.relations);
  assert.equal(fallback.edge, null);
  assert.ok(base.nodes.some((n) => n.id === fallback.state.focus));
});
