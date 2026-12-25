import type { Graph, KnowledgeNode } from '../model.ts';

export type Target = { kind: 'node' | 'relation'; id: string };
export type Passage = {
  id: string;
  kind: 'node' | 'experiment' | 'relation';
  title: string;
  text: string;
};

export function passages(graph: Graph, target: Target, question: string): Passage[] {
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  const edge = target.kind === 'relation' ? graph.relations.find((e) => e.id === target.id) : undefined;
  if (target.kind === 'relation' && !edge) return [];
  const roots = edge ? [edge.source, edge.target] : [target.id];
  if (roots.some((id) => !nodes.has(id))) return [];
  const direct = graph.relations.filter((e) => roots.includes(e.source) || roots.includes(e.target));
  const neighbors = new Set(direct.flatMap((e) => [e.source, e.target]));
  roots.forEach((id) => neighbors.delete(id));

  // Match adjacent Chinese characters and English words without maintaining a separate index.
  const terms = new Set(
    Array.from(question.toLowerCase().matchAll(/(?=(\p{Script=Han}{2}))|[a-z0-9]+/gu), (m) => m[1] || m[0]),
  );
  function score(value: string) {
    const text = value.toLowerCase();
    return [...terms].filter((t) => text.includes(t)).length;
  }
  const ranked = graph.nodes
    .filter((n) => neighbors.has(n.id))
    .map((n) => ({ n, rank: score(n.title) * 3 + score(n.summary) }))
    .sort((a, b) => b.rank - a.rank)
    .map((item) => item.n);
  const picked = new Set<KnowledgeNode>(roots.map((id) => nodes.get(id)!));
  for (const lens of ['domain', 'ecology', 'cognition']) {
    const best = ranked.find((n) => n.lens === lens);
    if (best) picked.add(best);
  }
  for (const n of ranked) {
    if (picked.size >= 8) break;
    picked.add(n);
  }
  const result: Passage[] = [];
  if (edge) {
    result.push({
      kind: 'relation',
      id: edge.id,
      title: edge.label,
      text: [nodes.get(edge.source)!.title, '→', nodes.get(edge.target)!.title, edge.reason]
        .join(' ')
        .slice(0, 500),
    });
  }
  for (const n of picked) {
    const x = n.extension;
    const overview = x?.sections?.find((s) => s.heading === '一句话理解')?.body || n.summary;
    const relevant = x?.sections
      ?.filter((s) => s.body !== overview)
      .map((s) => ({ text: s.body, rank: score(s.heading + s.body) }))
      .sort((a, b) => b.rank - a.rank)[0];
    const parts = [
      overview,
      relevant?.rank ? relevant.text : undefined,
      n.body,
      x?.principle,
      x?.limitations?.[0],
    ].filter(Boolean);
    result.push({
      kind: 'node',
      id: n.id,
      title: n.title,
      text: [...new Set(parts)].join('\n').slice(0, roots.includes(n.id) ? 720 : 310),
    });
  }
  const pickedIds = new Set([...picked].map((n) => n.id));
  const experiments =
    graph.research?.experiments.filter((exp) => exp.nodeIds.some((id) => pickedIds.has(id))) ?? [];
  for (const exp of experiments.slice(0, 3)) {
    const kind = { simulation: '模拟实验', code: '代码实验', device: '设备实验' }[exp.kind];
    const observation =
      exp.state === 'completed'
        ? exp.results.map((r) => r.conditions + r.observation).join('\n')
        : '尚未完成，暂无结论。';
    result.push({
      kind: 'experiment',
      id: exp.id,
      title: exp.title,
      text: [kind, exp.protocol, observation].join('\n').slice(0, 640),
    });
  }
  return result;
}
