import type { Store } from '../lib/model.ts';
import type { Catalog, ContentModule } from './contract.ts';

export function aggregate(base: Store, parts: ContentModule[]): Store {
  const output = structuredClone(base);
  const research: Catalog = output.research ?? {
    references: [],
    claims: [],
    evidence: [],
    experiments: [],
    questions: [],
    comparisons: [],
    journeys: [],
    history: [],
  };
  output.research = research;
  const nodesById = new Map(output.nodes.map((n) => [n.id, n]));
  const copies = structuredClone(parts);
  for (const part of copies) {
    for (const n of part.nodes ?? []) {
      output.nodes.push(n);
      nodesById.set(n.id, n);
    }
    output.relations.push(...(part.relations ?? []));
    for (const key of Object.keys(research) as (keyof Catalog)[]) {
      const records: Catalog[keyof Catalog][number][] = research[key];
      records.push(...(part[key] ?? []));
    }
  }
  for (const { nodeId, extension } of copies.flatMap((p) => p.extensions ?? [])) {
    const node = nodesById.get(nodeId);
    if (!node || node.extension) throw Error('扩展目标不存在或重复登记：' + nodeId);
    node.extension = extension;
  }
  return output;
}
