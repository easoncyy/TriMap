import { isDeepStrictEqual } from 'node:util';
import type { Catalog, Graph } from '../lib/model.ts';
import { assertContent } from './check.ts';

// Offline only. No network, DB credentials, feedback or history in the candidate.
export function prepareDraft(current: Graph & { draft?: Graph | null }, incoming: Graph): Graph {
  if (current.draft) throw Error('已有草稿，停止合并');
  assertContent(current);
  assertContent(incoming);
  const { nodes, relations, research } = structuredClone(current);
  const merged: Graph = { nodes, relations, ...(research ? { research } : {}) };
  function merge<T extends { id: string }>(items: T[], additions: T[]) {
    const existing = new Map(items.map((x) => [x.id, x]));
    for (const item of additions) {
      const old = existing.get(item.id);
      if (!old) items.push(structuredClone(item));
      else if (!isDeepStrictEqual(old, item)) throw Error('同 ID 内容冲突，需人工审核：' + item.id);
    }
  }
  for (const n of incoming.nodes) {
    const old = nodes.find((x) => x.id === n.id);
    if (!old) {
      nodes.push(structuredClone(n));
      continue;
    }
    if (old.lens !== n.lens || old.title !== n.title)
      throw Error('节点含义可能已变，需人工核对：' + n.id);
    if (!n.extension) continue;
    if (old.extension && !isDeepStrictEqual(old.extension, n.extension))
      throw Error('节点扩展冲突：' + n.id);
    old.extension = structuredClone(n.extension);
  }
  merge(relations, incoming.relations);
  if (incoming.research) {
    if (!research) merged.research = structuredClone(incoming.research);
    else
      for (const key of Object.keys(research) as (keyof Catalog)[]) {
        merge<Catalog[keyof Catalog][number]>(research[key], incoming.research[key]);
      }
  }
  assertContent(merged);
  return merged;
}
