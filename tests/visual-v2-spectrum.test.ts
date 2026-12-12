import { test } from 'node:test';
import assert from 'node:assert/strict';
import { materialOf, traceRays } from '../src/components/visual/spectrum.ts';
import { publication, countPublished } from '../src/components/visual/metrics.ts';
import type { Graph, Experiment } from '../src/lib/model.ts';

test('visual materials distinguish research roles and preserve each map source', () => {
  assert.deepEqual(
    ['典型任务', '核心能力', '论文', '数据资源', '研究问题', '模拟实验'].map((kind) =>
      materialOf(kind, false),
    ),
    ['source', 'concept', 'paper', 'dataset', 'question', 'experiment'],
  );
  assert.equal(materialOf('研究问题', true), 'source');
});

test('ray order includes the actual mirror and stops at the selection, even in a cycle', () => {
  const segments = [
    { id: 'a', source: 'task', target: 'mirror:a' },
    { id: 'b', source: 'mirror:a', target: 'vision' },
    { id: 'c', source: 'mirror:b', target: 'vision' },
    { id: 'd', source: 'mirror:b', target: 'task' },
    { id: 'e', source: 'other', target: 'mirror:c' },
  ];
  assert.deepEqual(
    [...traceRays(segments, 'task', 'vision')],
    [
      ['a', 0],
      ['b', 1],
    ],
  );
  assert.deepEqual([...traceRays(segments, 'task', 'mirror:b')], [['d', 0]]);
  for (const focus of [undefined, 'task', 'other', 'hidden'])
    assert.equal(traceRays(segments, 'task', focus).size, 0);
});
test('unstructured links count a preprint once, even with versions, and skip other resources', () => {
  const sources = [
    'https://arxiv.org/pdf/2301.00001v2.pdf',
    'https://arxiv.org/abs/2301.00001',
    'https://example.invalid/project',
    'note',
  ];
  const graph: Graph = {
    nodes: [
      {
        id: 'example',
        title: '示例',
        status: '待核实',
        kind: '技术方法',
        lens: 'domain',
        summary: '',
        body: '',
        sources,
        x: 0,
        y: 0,
      },
    ],
    relations: [],
  };
  assert.equal(publication('https://arxiv.org/search/'), undefined);
  assert.deepEqual(countPublished(graph), { nodes: 1, relations: 0, papers: 1, experiments: 0 });
});
test('the catalogue counts papers and only experiments with completed reports', () => {
  const base: Experiment = {
    id: 'example',
    title: '测试',
    nodeIds: ['task'],
    protocol: '示例',
    kind: 'simulation',
    state: 'completed',
    results: [],
    review: '待作者复核',
  };
  const graph: Graph = {
    nodes: [],
    relations: [],
    research: {
      claims: [],
      evidence: [],
      questions: [],
      comparisons: [],
      journeys: [],
      history: [],
      references: [
        { id: 'a', type: 'paper', title: '示例', reading: '未核对', url: 'https://example.invalid/a' },
        { id: 'b', type: 'code', title: '示例', reading: '未核对', url: 'https://example.invalid/b' },
      ],
      experiments: [
        base,
        { ...base, id: 'planned', state: 'planned' },
        {
          ...base,
          id: 'sample',
          results: [
            {
              id: 'sample-1',
              recordedAt: '2026-12-12',
              conditions: '测试夹具',
              observation: '仅用于计数测试',
              artifacts: [{ type: 'data', src: '/test.csv', credit: '示例', alt: '示例' }],
              review: '待作者复核',
            },
          ],
        },
      ],
    },
  };
  assert.deepEqual(countPublished(graph), { nodes: 0, relations: 0, papers: 1, experiments: 1 });
});
