import { assertContent } from './check.ts';
import type { Graph, Store } from '../lib/model.ts';
import { graphChanges } from '../lib/diff.ts';

function snapshot({ nodes, relations, research }: Graph): Graph {
  return structuredClone({ nodes, relations, ...(research !== undefined ? { research } : {}) });
}

export function saveDraft(store: Store, input: Graph) {
  // Old editors submit only nodes and relations. Preserve the active catalogue.
  const active = store.draft ?? store;
  const draft = snapshot({
    ...input,
    research: input.research === undefined ? active.research : input.research,
  });
  assertContent(draft);
  store.draft = draft;
}

export function publishDraft(store: Store, reason: string) {
  if (!store.draft) throw Error('没有待发布的草稿');
  if (typeof reason !== 'string' || !reason.trim()) throw Error('请填写发布说明');
  assertContent(store.draft);
  store.revisions.unshift({
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    reason: reason.slice(0, 1000),
    changes: graphChanges(store, store.draft),
    ...snapshot(store),
  });
  store.nodes = store.draft.nodes;
  store.relations = store.draft.relations;
  if (store.draft.research) store.research = store.draft.research;
  else delete store.research;
  store.draft = null;
}

export function restoreDraft(store: Store, id: string) {
  const version = store.revisions.find((v) => v.id === id);
  if (!version) throw Error('版本不存在');
  store.draft = snapshot(version);
}
