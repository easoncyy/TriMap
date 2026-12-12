import type { Graph, Relation } from '../../lib/model.ts';
import { paperNotes } from './cards.ts';
import { urls } from './legacy.ts';
import { ecosystemLinks, relations } from './relations.ts';
import { timeline, timelineLinks } from './timeline.ts';

// 仅生成交互层可接受的 Visit。事件 ID 属于时间轴，不能当作节点、研究记录或关系 ID。
function visit<K extends 'node' | 'relation' | 'reference' | 'evidence' | 'question'>(kind: K, id: string) {
  return { kind, id };
}

const sources = new Map(ecosystemLinks.map((e) => [e.id, e.referenceIds]));
const original = new Map(relations.map((e) => [e.id, e]));

export function getEcosystemNavigation(graph: Readonly<Graph>) {
  const nodes = new Map(graph.nodes.filter((n) => n.lens === 'ecology').map((n) => [n.id, n]));
  const research = graph.research;
  // 版本变化后，旧表号和结论不能自动沿用。
  const refs = new Set(research?.references.filter((r) => urls[r.id] === r.url).map((r) => r.id));
  const hasRef = (id: string) => refs.has(id);
  const papers = paperNotes.flatMap((p) => {
    const ext = nodes.get(p.nodeId)?.extension;
    const cited = (id: string) => hasRef(id) && ext?.referenceIds?.includes(id);
    if (!cited(p.referenceId) || !cited(p.codeId)) return [];
    const claim = research?.claims.find(
      (c) => c.id === 'claim-ecosystem-' + p.key && ext?.claimIds?.includes(c.id),
    );
    if (!claim) return [];
    const ev = research?.evidence.find(
      (e) =>
        e.id === 'ev-ecosystem-' + p.key &&
        claim.evidenceIds.includes(e.id) &&
        e.referenceIds?.includes(p.referenceId),
    );
    const question = research?.questions.find(
      (q) => q.id === 'rq-ecosystem-' + p.key && q.nodeIds.includes(p.nodeId) && q.claimIds.includes(claim.id),
    );
    if (!ev?.locator || !question) return [];
    return [
      {
        key: p.key,
        method: p.method,
        locator: ev.locator,
        node: visit('node', p.nodeId),
        paper: visit('reference', p.referenceId),
        code: visit('reference', p.codeId),
        evidence: visit('evidence', ev.id),
        question: visit('question', question.id),
      },
    ];
  });

  const events = timeline
    .filter((t) =>
      t.referenceIds.every((id) => hasRef(id) && nodes.get(t.nodeId)?.extension?.referenceIds?.includes(id)),
    )
    .map((t) => ({
      ...t,
      node: visit('node', t.nodeId),
      references: t.referenceIds.map((id) => visit('reference', id)),
    }));
  const byEvent = new Map(events.map((t) => [t.id, t]));
  const known = new Set(graph.nodes.map((n) => n.id));
  const mirrors = new Map<string, string>();
  // StudyEdge 支持 referenceIds。只对原文、端点和版本都匹配的关系补引用，不写回正式图谱。
  const edges = graph.relations.map((edge): Relation & { referenceIds?: string[] } => {
    const base = original.get(edge.id);
    const ids = sources.get(edge.id);
    if (
      !base ||
      !ids?.every(hasRef) ||
      !known.has(edge.source) ||
      !known.has(edge.target) ||
      base.source !== edge.source ||
      base.target !== edge.target ||
      base.label !== edge.label ||
      base.reason !== edge.reason
    )
      return edge;
    mirrors.set(edge.source + '>' + edge.target, edge.id);
    return { ...edge, referenceIds: [...ids] };
  });
  const links = timelineLinks.flatMap((link) => {
    const start = byEvent.get(link.source),
      end = byEvent.get(link.target);
    if (!start || !end) return [];
    // 图谱从后续方法指向前作或数据。时间先后不借用同端点的其他关系。
    const edgeId = link.type === '时间先后' ? undefined : mirrors.get(end.nodeId + '>' + start.nodeId);
    if (link.type !== '时间先后' && !edgeId) return [];
    return [{ ...link, from: start.node, to: end.node, relation: edgeId ? visit('relation', edgeId) : undefined }];
  });
  return { papers, events, links, studyGraph: { nodes: graph.nodes, relations: edges, research } };
}
