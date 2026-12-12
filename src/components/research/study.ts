import { builtInJourneys } from '../../content/journeys/index.ts';
import type { RecordItem, Catalog, Published, StudyGraph, StudyNode, Step, StudyEdge } from './catalog.ts';

export const views = {
  search: '全局搜索',
  journeys: '学习路线',
  compare: '节点比较',
  lab: '实验室',
  research: '研究中心',
};
export type StudyView = keyof typeof views;
export type Pair = [string, string];
export const categories = {
  node: '节点',
  reference: '论文与资料',
  experiment: '实验',
  question: '研究问题',
  journey: '学习路线',
  relation: '关系',
  evidence: '证据',
  record: '研究记录',
};
export type Visit = { kind: keyof typeof categories; id: string };
export type Entry = Visit & { title: string; text: string };
export type Journey = {
  id: string;
  title: string;
  summary?: string;
  steps: (Step & { node: StudyNode; edge?: StudyEdge })[];
};

export const identity = (v: Visit) => v.kind + ':' + v.id;
export function safeHref(value: string, local = false) {
  if (local && /^\/(?!\/)/.test(value) && !/[\\\s]/.test(value)) return value;
  if (!/^https?:\/\//i.test(value)) return;
  try {
    const url = new URL(value);
    if (!url.username && !url.password) return url.href;
  } catch {
    return;
  }
}
export const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s_\-·]/g, '');
export function search(entries: Entry[], query: string) {
  const words = query.trim().split(/\s+/).map(normalize),
    exact = normalize(query);
  return entries
    .filter((e) => words.every((w) => e.text.includes(w)))
    .sort((a, b) => {
      const score = (e: Entry) =>
        normalize(e.title) === exact ? 0 : normalize(e.title).includes(words[0]) ? 1 : 2;
      return score(a) - score(b);
    });
}

export function createStudy({ nodes, relations, research }: StudyGraph, published: Published[] = []) {
  const data: Catalog = {
    references: [],
    claims: [],
    evidence: [],
    experiments: [],
    questions: [],
    comparisons: [],
    journeys: [],
    history: [],
    ...research,
  };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges: StudyEdge[] = relations.filter((e) => byId.has(e.source) && byId.has(e.target));
  const edgeById = new Map(edges.map((e) => [e.id, e]));
  const journeys: Journey[] = [];
  for (const route of data.journeys) {
    const local = builtInJourneys.find(
      (j) =>
        j.id === route.id &&
        j.steps.every((s, i) => route.steps[i]?.nodeId === s.nodeId) &&
        j.steps.length === route.steps.length,
    );
    const steps = route.steps.flatMap((s, i) => {
      const node = byId.get(s.nodeId),
        prev = route.steps[i - 1]?.nodeId;
      if (!node) return [];
      const connects = (e: StudyEdge) =>
        (e.source === prev && e.target === node.id) || (e.target === prev && e.source === node.id);
      const edge = s.relationId ? edgeById.get(s.relationId) : edges.find(connects);
      if (s.relationId && (!edge || !connects(edge))) return [];
      return [{ ...local?.steps[i], ...s, node, edge, relationId: edge?.id }];
    });
    if (steps.length && steps.length === route.steps.length)
      journeys.push({ ...route, summary: local?.summary, steps });
  }

  const neighbors = (id: string) =>
    new Set(edges.flatMap((e) => (e.source === id ? [e.target] : e.target === id ? [e.source] : [])));
  const experiments = (ids: string[], explicit: string[] = []) =>
    data.experiments.filter((e) => explicit.includes(e.id) || e.nodeIds.some((n) => ids.includes(n)));
  const questions = (ids: string[], explicit: string[] = [], claims: string[] = []) =>
    data.questions.filter(
      (q) =>
        explicit.includes(q.id) ||
        q.nodeIds.some((n) => ids.includes(n)) ||
        q.claimIds.some((c) => claims.includes(c)),
    );
  function changedNodes(changes: string[] = []) {
    return changes.flatMap((change) => {
      const hit = /^(新增|修改)(节点|关系)：(.+)$/.exec(change);
      if (!hit) return [];
      const matches =
        hit[2] === '节点' ? nodes.filter((n) => n.title === hit[3]) : edges.filter((e) => e.label === hit[3]);
      if (matches.length !== 1) return [];
      const value = matches[0];
      return 'source' in value ? [value.source, value.target] : [value.id];
    });
  }
  const records: RecordItem[] = [
    ...data.history,
    ...published.map((r) => ({ ...r, nodeIds: changedNodes(r.changes) })),
  ]
    .map((r) => {
      const item: Partial<RecordItem> = r;
      const ids = nodes
        .filter((n) => r.nodeIds.includes(n.id) || n.extension?.revisionIds?.includes(r.id))
        .map((n) => n.id);
      const linked = r.nodeIds.flatMap((id) => byId.get(id)?.extension?.questionIds ?? []);
      const questionIds = questions(r.nodeIds, [...linked, ...(item.questionIds ?? [])]).map((q) => q.id);
      return { ...r, nodeIds: ids, questionIds };
    })
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const entries: Entry[] = [];
  function add(kind: Visit['kind'], id: string, title: string, ...fields: unknown[]) {
    entries.push({ kind, id, title, text: normalize([title, id, categories[kind], ...fields].join(' ')) });
  }
  for (const n of nodes) {
    const x = n.extension;
    add(
      'node',
      n.id,
      n.title,
      n.summary,
      n.body,
      n.kind,
      n.sources,
      x?.nameEn,
      x?.nameZh,
      x?.aliases,
      x?.principle,
      x?.applications,
      x?.inputs,
      x?.outputs,
      x?.limitations,
      x?.sections?.map((s) => s.heading + s.body),
    );
  }
  for (const e of edges) add('relation', e.id, e.label, e.reason, e.mechanism);
  for (const r of data.references) add('reference', r.id, r.title, r.authors, r.year, r.doi, r.url);
  for (const e of data.experiments)
    add(
      'experiment',
      e.id,
      e.title,
      e.protocol,
      e.results.map((r) => r.observation),
    );
  for (const q of data.questions)
    add(
      'question',
      q.id,
      q.question,
      data.claims.filter((c) => q.claimIds.includes(c.id)).map((c) => c.statement),
    );
  for (const j of journeys)
    add(
      'journey',
      j.id,
      j.title,
      j.steps.map((s) => s.goal),
    );
  for (const e of data.evidence) add('evidence', e.id, e.detail, e.locator);
  for (const r of records) add('record', r.id, r.reason, r.reflection, r.next, r.changes);
  return {
    data,
    byId,
    nodes,
    edges,
    edgeById,
    journeys,
    records,
    entries,
    neighbors,
    experiments,
    questions,
  };
}
export type Study = ReturnType<typeof createStudy>;
export function compare(study: Study, left: StudyNode, right: StudyNode) {
  const a = left.extension?.prerequisiteIds ?? [],
    b = right.extension?.prerequisiteIds ?? [];
  const na = study.neighbors(left.id),
    nb = study.neighbors(right.id);
  const others = study.nodes.filter((n) => n.id !== left.id && n.id !== right.id);
  return {
    common: others.filter((n) => na.has(n.id) && nb.has(n.id)),
    prerequisites: others.filter((n) => a.includes(n.id) && b.includes(n.id)),
    only: [a, b].map((side, i) => others.filter((n) => side.includes(n.id) && !(i ? a : b).includes(n.id))),
    curated: study.data.comparisons.find(
      (c) => c.nodeIds.length === 2 && c.nodeIds.includes(left.id) && c.nodeIds.includes(right.id),
    ),
  };
}
export function readProgress(raw: string | null, journeys: Journey[]) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw || '{}');
  } catch {
    return {} as Record<string, number>;
  }
  const progress: Record<string, number> = {};
  for (const j of journeys) {
    const i = (parsed as Record<string, unknown>)?.[j.id];
    if (typeof i === 'number' && Number.isInteger(i) && i >= 0 && i <= j.steps.length) progress[j.id] = i;
  }
  return progress;
}
