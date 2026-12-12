export type Material = 'source' | 'paper' | 'dataset' | 'question' | 'experiment' | 'concept';
export function materialOf(kind: string, source: boolean): Material {
  if (source || /典型任务|核心任务/.test(kind)) return 'source';
  if (/论文|代表成果|paper/i.test(kind)) return 'paper';
  if (/数据集|数据资源|dataset/i.test(kind)) return 'dataset';
  if (/问题|假设|question/i.test(kind)) return 'question';
  if (/实验|experiment/i.test(kind)) return 'experiment';
  return 'concept';
}

type Segment = { id: string; source: string; target: string };
// Trace only displayed segments, including mirrors. Do not infer missing links
// or change the semantic direction of a stored relation.
export function traceRays(edges: readonly Segment[], root?: string, focus?: string) {
  const ranks = new Map<string, number>();
  if (!root || !focus || root === focus) return ranks;
  const adjacency = new Map<string, Segment[]>();
  for (const e of edges) {
    for (const id of [e.source, e.target]) {
      if (!adjacency.has(id)) adjacency.set(id, []);
      adjacency.get(id)!.push(e);
    }
  }
  const queue = [root],
    prev = new Map<string, { id: string; via: string }>();
  for (let i = 0; i < queue.length && !prev.has(focus); i++) {
    const id = queue[i];
    for (const e of adjacency.get(id) ?? []) {
      const next = e.source === id ? e.target : e.source;
      if (next === root || prev.has(next)) continue;
      prev.set(next, { id, via: e.id });
      queue.push(next);
    }
  }
  const ids = [];
  for (let id = focus; prev.has(id); ) {
    const p = prev.get(id)!;
    ids.push(p.via);
    id = p.id;
  }
  ids.reverse().forEach((id, i) => ranks.set(id, i));
  return ranks;
}
