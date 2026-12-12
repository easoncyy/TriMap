import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { aggregate } from '../src/content/aggregate.ts';
import { checkContent } from '../src/content/check.ts';
import { example } from '../docs/trimap-v2/example.ts';
import pack from '../src/content/journeys/index.ts';
import { createStudy, compare, readProgress, safeHref, search } from '../src/components/research/study.ts';
import type { Store } from '../src/lib/model.ts';

const ids = ['task', 'vision', 'feedback', 'other'];
const base: Store = {
  nodes: ids.map((id) => ({
    id,
    title: id,
    lens: 'domain',
    status: '待核实',
    kind: '节点',
    summary: id,
    body: '旧版正文',
    sources: ['资料'],
    x: 0,
    y: 0,
  })),
  relations: [{ id: 'r1', source: 'vision', target: 'task', label: '关系', reason: '依据' }],
  draft: null,
  feedback: [],
  revisions: [],
};
const make = () => aggregate(base, [example]);

test('five learning paths connect 21 real stations, including reverse traversal', () => {
  const baseline = JSON.parse(readFileSync(new URL('../src/content/baseline.json', import.meta.url), 'utf8'));
  const visited = new Set<string>();
  assert.equal(pack.journeys.length, 5);
  for (const j of pack.journeys)
    j.steps.forEach((s, i) => {
      assert.ok(baseline.nodes.includes(s.nodeId));
      visited.add(s.id);
      if (i)
        assert.deepEqual(
          baseline.relations[s.relationId!].split('>').sort(),
          [j.steps[i - 1].nodeId, s.nodeId].sort(),
        );
    });
  assert.equal(visited.size, 21);
});
test('first visit, progress restore, completion, corrupt data and obsolete routes', () => {
  const { journeys } = createStudy(make());
  for (const raw of [null, '{', 'null', '{"journey-example":-1}', '{"journey-example":3}', '{"unknown":0}'])
    assert.deepEqual(readProgress(raw, journeys), {});
  for (const index of [0, 1, 2])
    assert.equal(
      readProgress(JSON.stringify({ 'journey-example': index }), journeys)['journey-example'],
      index,
    );
});
test('invalid topology cannot become a learning path or be repaired with synthetic edges', () => {
  const graph = make();
  assert.equal(createStudy(graph).journeys.length, 1);
  graph.relations[0].target = 'feedback';
  assert.equal(createStudy(graph).journeys.length, 0);
  graph.nodes = [];
  const empty = createStudy(graph);
  assert.deepEqual(empty.edges, []);
  assert.deepEqual(empty.journeys, []);
  assert.deepEqual(createStudy({ nodes: [], relations: [] }).entries, []);
});
test('legacy body and structured fields are searchable without changing the snapshot', () => {
  const graph = make(),
    before = structuredClone(graph);
  const { entries } = createStudy(graph);
  for (const [query, kind] of [
    ['抓放任务', 'node'],
    ['TABLETOP pick', 'node'],
    ['旧版正文', 'node'],
    ['LeRobot', 'reference'],
    ['足以完成', 'question'],
    ['分阶段记录示例', 'experiment'],
    ['从识别到操作', 'journey'],
  ]) {
    assert.ok(
      search(entries, query).some((r) => r.kind === kind),
      query,
    );
  }
  assert.deepEqual(graph, before);
  assert.deepEqual(checkContent(graph).errors, []);
});
test('comparison distinguishes prerequisites, common neighbors and curated evidence', () => {
  const graph = make(),
    [left, right] = graph.nodes;
  graph.relations.push(
    ...[left, right].map((n) => ({
      id: 'e' + n.id,
      source: n.id,
      target: 'other',
      label: '相关',
      reason: '',
    })),
  );
  left.extension!.prerequisiteIds = ['feedback', 'other'];
  right.extension = { review: '待作者复核', prerequisiteIds: ['feedback'] };
  const data = createStudy(graph),
    diff = compare(data, left, right);
  assert.deepEqual(
    diff.common.map((n) => n.id),
    ['other'],
  );
  assert.deepEqual(
    diff.prerequisites.map((n) => n.id),
    ['feedback'],
  );
  assert.deepEqual(
    diff.only.map((group) => group.map((n) => n.id)),
    [['other'], []],
  );
  assert.equal(diff.curated?.id, 'cmp-example');
  assert.equal(compare(data, left, graph.nodes[2]).curated, undefined);
});
test('research timeline orders by date, resolves questions, ignores ambiguous edit labels', () => {
  const graph = make();
  graph.research!.history = [
    {
      id: 'rev-test',
      date: '2026-01-01',
      nodeIds: ['task'],
      reason: '测试',
      reflection: '测试',
      next: '测试',
      evidenceIds: [],
      review: '待作者复核',
    },
  ];
  graph.nodes[2].title = 'other';
  const { records } = createStudy(graph, [
    {
      id: 'old',
      date: '2026-01-02',
      reason: '测试',
      changes: ['修改节点：other', '移除节点：vision', '新增节点：task'],
    },
  ]);
  assert.deepEqual(
    records.map((r) => r.id),
    ['old', 'rev-test'],
  );
  assert.deepEqual(records[0].nodeIds, ['task']);
  assert.deepEqual(records[1].questionIds, ['rq-example']);
});
test('invalid and executable links remain inert while local media work', () => {
  for (const url of ['javascript:void(0)', 'https://', '//outside', '/\\outside', 'data:text/html,x'])
    assert.equal(safeHref(url, true), undefined);
  assert.equal(safeHref('/experiments/a.svg', true), '/experiments/a.svg');
  assert.equal(safeHref('https://example.org'), 'https://example.org/');
});
