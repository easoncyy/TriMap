import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { tsImport } from 'tsx/esm/api';
import { createStudy } from '../src/components/research/study.ts';
import type { KnowledgeNode, Reference } from '../src/lib/model.ts';

const { KnowledgeReader }: typeof import('../src/components/knowledge/Readers.tsx') = await tsImport(
  '../src/components/knowledge/Readers.tsx',
  import.meta.url,
);
const { seed }: typeof import('../src/lib/seed.ts') = await tsImport('../src/lib/seed.ts', import.meta.url);

function render(node: KnowledgeNode, references: Reference[] = []) {
  const study = createStudy({ nodes: [node], relations: [] });
  study.data.references = references;
  return renderToStaticMarkup(
    createElement(KnowledgeReader, {
      node,
      study,
      onCompare() {},
      onVisit() {},
    }),
  );
}

test('reading promotes 一句话理解 once for existing nodes and preserves the original snapshot', () => {
  for (const id of ['task', 'vision', 'feedback', 'infra-async']) {
    const node = structuredClone(seed.nodes.find((n) => n.id === id)!);
    const sentence = '扩展概览 ' + id;
    node.extension = {
      review: '待作者复核',
      sections: [
        { heading: '来源与定位', body: '第 2 节，第 3 段' },
        { heading: '一句话理解', body: sentence },
      ],
    };
    const original = structuredClone(node);
    const html = render(node);
    assert.ok(html.includes('<h3>30 秒概览</h3><p>' + sentence + '</p>'), id);
    assert.equal(html.split(sentence).length, 2);
    assert.ok(!html.includes(node.summary) && !html.includes('一句话理解'));
    assert.ok(html.includes('第 2 节，第 3 段'));
    assert.deepEqual(node, original);
  }
});

test('one external link per URL with working citations in overview and paragraphs', () => {
  const node = structuredClone(seed.nodes.find((n) => n.id === 'task')!);
  const primary: Reference = {
    id: 'ref-a',
    url: 'https://example.org/',
    title: '结构化资料',
    type: 'other',
    reading: '未核对',
  };
  const refs = [
    primary,
    { ...primary, id: 'ref-alias', url: 'https://EXAMPLE.org', title: '同一资料' },
    { ...primary, id: 'ref-b', url: 'https://example.org/doc#p2', title: '段落资料' },
  ];
  node.sources = [
    ' https://example.org ',
    'https://example.org/doc#p2',
    '资料备注',
    'https://example.org/old',
    'https://example.org/old',
  ];
  node.extension = {
    review: '待作者复核',
    referenceIds: ['ref-a'],
    sections: [
      {
        heading: '一句话理解',
        body: '新概览',
        referenceIds: ['ref-alias', 'ref-a'],
        media: [{ type: 'image', src: '/chart.svg', alt: '附图', credit: '图注' }],
      },
      { heading: '方法', body: '见第 2 段', referenceIds: ['ref-a', 'ref-b'] },
    ],
  };
  const html = render(node, refs);
  const sources = html.split('data-sources=""')[1];
  assert.ok(sources.includes('结构化资料') && sources.includes('未核对') && sources.includes('资料备注'));
  assert.ok(html.includes('alt="附图"') && html.includes('见第 2 段'));
  assert.deepEqual(
    [...html.matchAll(/href="(https?:[^"]+)"/g)].map((m) => m[1]),
    ['https://example.org/', 'https://example.org/doc#p2', 'https://example.org/old'],
  );
  const citations = [...html.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  assert.equal(citations.length, 3);
  assert.equal(citations[0], citations[1]);
  assert.notEqual(citations[1], citations[2]);
  for (const id of citations) assert.ok(sources.includes('id="' + id + '"'));
});

test('legacy summaries, plain text and unsafe sources retain their fallback behavior', () => {
  const node = structuredClone(seed.nodes.find((n) => n.id === 'infra-async')!);
  node.sources = ['本地笔记', 'javascript:void(0)'];
  const html = render(node);
  assert.ok(html.includes(node.summary) && html.includes(node.body));
  assert.ok(html.includes('本地笔记') && !html.includes('href='));
  node.extension = { review: '待作者复核', sections: [{ heading: '原理', body: '技术内容' }] };
  assert.ok(render(node).includes(node.summary));
});
