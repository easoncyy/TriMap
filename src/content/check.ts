import { validateGraph, type Graph } from '../lib/model.ts';
import { catalogSchema, extensionSchema } from './contract.ts';

export const coreIds = [
  'task',
  'vision',
  'feedback',
  'latency',
  'course',
  'lerobot',
  'libero',
  'infra',
  'question',
  'comparison',
  'experiment',
];
export function checkContent(graph: Graph) {
  const errors: string[] = [],
    warnings: string[] = [];
  let sourced = 0,
    structured = 0;
  const report = {
    errors,
    warnings,
    coverage: { nodes: graph.nodes.length, relations: graph.relations.length, sourced, structured },
  };
  try {
    validateGraph(graph.nodes, graph.relations);
  } catch (e) {
    errors.push(String(e));
    return report;
  }
  if (graph.research === null) {
    errors.push('research 必须为对象');
    return report;
  }
  const parsed = catalogSchema.safeParse(
    graph.research ?? {
      references: [],
      claims: [],
      evidence: [],
      experiments: [],
      questions: [],
      comparisons: [],
      journeys: [],
      history: [],
    },
  );
  if (!parsed.success) {
    errors.push(parsed.error.message);
    return report;
  }
  const catalog = parsed.data;
  const seen = new Set<string>();
  function index(items: { id: string }[], prefix?: string) {
    const set = new Set<string>();
    for (const { id } of items) {
      if (prefix && (!id.startsWith(prefix + '-') || !/^[a-z][a-z0-9]*(-[a-z0-9]+)+$/.test(id)))
        errors.push('ID 格式 ' + id + ' 应使用 ' + prefix + '-');
      if (seen.has(id)) errors.push('重复 ID ' + id);
      seen.add(id);
      set.add(id);
    }
    return set;
  }
  const nodes = index(graph.nodes);
  // Prior schemas only required uniqueness within each of the two ID namespaces.
  if (!graph.research && !graph.nodes.some((n) => n.extension)) seen.clear();
  const relations = index(graph.relations);
  const references = index(catalog.references, 'ref'),
    claims = index(catalog.claims, 'claim'),
    evidence = index(catalog.evidence, 'ev');
  const experiments = index(catalog.experiments, 'exp'),
    questions = index(catalog.questions, 'rq'),
    comparisons = index(catalog.comparisons, 'cmp');
  const journeys = index(catalog.journeys, 'journey'),
    history = index(catalog.history, 'rev');
  const resultKinds = new Map<string, string>();
  const check = (owner: string, ids: string[] | undefined, target: Set<string>) => {
    for (const id of ids ?? []) if (!target.has(id)) errors.push(owner + ' 指向不存在的 ID ' + id);
  };
  const connected = new Set<string>();
  const pairs = new Set<string>();
  for (const edge of graph.relations) {
    const pair = JSON.stringify([edge.source, edge.target, edge.label]);
    if (pairs.has(pair)) warnings.push(edge.id + ' 关系端点及含义重复');
    pairs.add(pair);
    connected.add(edge.source);
    connected.add(edge.target);
    if (
      edge.claimIds !== undefined &&
      (!Array.isArray(edge.claimIds) || edge.claimIds.some((id) => typeof id !== 'string'))
    )
      errors.push(edge.id + ' claimIds 无效');
    else check(edge.id, edge.claimIds, claims);
  }
  const citedEvidence = new Set(
    catalog.evidence.filter((e) => e.referenceIds?.some((id) => references.has(id))).map((e) => e.id),
  );
  const citedClaims = new Set(
    catalog.claims.filter((c) => c.evidenceIds.some((id) => citedEvidence.has(id))).map((c) => c.id),
  );
  const names = new Map<string, string>();
  for (const n of graph.nodes) {
    const id = n.id;
    if (!connected.has(id)) warnings.push(id + ' 孤立节点');
    if (!n.body.trim() || n.body === n.summary || /待补充|框架样例|尚无真实实验|TODO|占位/.test(n.body))
      warnings.push(id + ' 正文需补充');
    const ext = extensionSchema.optional().safeParse(n.extension);
    if (!ext.success) {
      errors.push(id + ' ' + ext.error.message);
      continue;
    }
    const x = ext.data;
    for (const name of [n.title, x?.nameZh, x?.nameEn, ...(x?.aliases ?? [])]) {
      if (!name) continue;
      const key = name.normalize('NFKC').replace(/\s/g, '').toLowerCase();
      const other = names.get(key);
      if (other && other !== id) warnings.push(id + ' 与 ' + other + ' 同名或别名重合，检查是否重复');
      names.set(key, id);
    }
    const refs = [...(x?.referenceIds ?? []), ...(x?.sections?.flatMap((s) => s.referenceIds ?? []) ?? [])];
    check(id, refs, references);
    if (
      n.sources.some((s) => /^https?:\/\//i.test(s)) ||
      refs.some((r) => references.has(r)) ||
      x?.claimIds?.some((c) => citedClaims.has(c))
    )
      sourced++;
    if (x?.sections?.length) structured++;
    if (
      coreIds.includes(id) &&
      (!x?.sections?.length || !x.difficulty || !x.minutes || !x.limitations?.length)
    )
      warnings.push(id + ' 核心节点缺少分段、难度、阅读时间或局限');
    check(id, x?.claimIds, claims);
    check(id, x?.questionIds, questions);
    check(id, x?.journeyIds, journeys);
    check(id, x?.experimentIds, experiments);
    check(id, x?.comparisonIds, comparisons);
    check(id, x?.revisionIds, history);
    check(id, x?.prerequisiteIds, nodes);
    check(id, x?.nextIds, nodes);
  }
  for (const e of catalog.experiments) {
    check(e.id, e.nodeIds, nodes);
    index(e.results, 'result');
    if ((e.state === 'completed' && !e.results.length) || (e.state === 'planned' && e.results.length))
      errors.push(e.id + ' 实验状态与结果不符');
    for (const result of e.results) resultKinds.set(result.id, e.kind);
  }
  for (const e of catalog.evidence) {
    check(e.id, e.referenceIds, references);
    if (e.type === '文献' && (!e.referenceIds?.length || !e.locator)) errors.push(e.id + ' 缺少文献或定位');
    if (e.resultId && e.verification === '未验证') warnings.push(e.id + ' 结果已关联，尚未验证');
    if (e.resultId && !resultKinds.has(e.resultId)) errors.push(e.id + ' 实验结果不存在');
    const proof = {
      代码已运行: ['代码运行', 'code'],
      模拟已验证: ['模拟实验', 'simulation'],
      真实设备已验证: ['真实测量', 'device'],
    };
    if (e.verification !== '未验证') {
      const [type, kind] = proof[e.verification];
      if (type !== e.type || resultKinds.get(e.resultId ?? '') !== kind)
        errors.push(e.id + ' 验证状态缺少相应实验依据');
    }
  }
  for (const c of catalog.claims) {
    check(c.id, c.evidenceIds, evidence);
    if (
      c.type === '文献结论' &&
      !catalog.evidence.some((e) => c.evidenceIds.includes(e.id) && e.type === '文献')
    )
      errors.push(c.id + ' 文献结论无文献依据');
    if (c.type === '本组分析' && !c.evidenceIds.length) warnings.push(c.id + ' 分析尚无依据');
  }
  for (const item of [...catalog.questions, ...catalog.comparisons, ...catalog.history]) {
    check(item.id, item.nodeIds, nodes);
    if ('claimIds' in item) check(item.id, item.claimIds, claims);
    else check(item.id, item.evidenceIds, evidence);
  }
  for (const journey of catalog.journeys) {
    index(journey.steps, 'step');
    journey.steps.forEach((s, i) => {
      check(s.id, [s.nodeId], nodes);
      if (s.experimentId) check(s.id, [s.experimentId], experiments);
      if (s.relationId) {
        check(s.id, [s.relationId], relations);
        const prev = journey.steps[i - 1]?.nodeId;
        const edge = graph.relations.find((e) => e.id === s.relationId);
        if (
          !edge ||
          !(
            (edge.source === prev && edge.target === s.nodeId) ||
            (edge.target === prev && edge.source === s.nodeId)
          )
        )
          errors.push(s.id + ' 路径关系不连接前后步骤');
      }
    });
  }
  Object.assign(report.coverage, { sourced, structured });
  return report;
}

export function assertContent(graph: Graph) {
  const { errors } = checkContent(graph);
  if (errors.length) throw Error(errors.slice(0, 3).join('、'));
}
