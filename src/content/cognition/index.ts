import type { ContentModule, Evidence, KnowledgeExtension, KnowledgeSection } from '../contract.ts';
import { inquiries, type Lab } from './questions.ts';
import { contrasts, axes } from './comparisons.ts';
import { methods } from './methods.ts';
import {
  review,
  references,
  literature,
  sharedSources,
  simulation,
  refId,
  paperEvidence,
  observations,
} from './evidence.ts';

export { inquiries, contrasts, methods };

const slug = (code: string) => code.toLowerCase();
const nodeId = (code: string) => (code === 'Q02' ? 'question' : 'node-cognition-' + slug(code));
const questionId = (code: string) => 'rq-cognition-' + slug(code);
const compareId = (key: string) => 'cmp-cognition-' + key;
const labIds = { A: 'exp-a', B: 'exp-b', C: 'exp-c' };
const reviewNotice = 'AI 辅助研究分析，待作者复核。案例中的拟议试验不代表成员经历。';
const links: Record<string, string[]> = {
  Q01: ['feedback'],
  Q02: ['timing', 'threshold'],
  Q03: ['scale'],
  Q07: ['scale'],
  Q08: ['memory'],
  Q09: ['feedback'],
  Q10: ['threshold'],
};
const hypotheses: Record<string, string> = {
  Q01: '固定杯型和摆位时，用人工框替换预测框会降低抓空比例。',
  Q02: '动作更新周期不变时，缩短推理等待会减少实机超时并提高自主放稳率。',
  Q03: '在需要语言消歧的回合，同族大模型减少的误选多于额外超时。',
  Q04: '支撑高度变化后，加入已配准深度会降低垂直误差的第 95 百分位数。',
  Q05: '只替换语义选物模块即可保留端到端方案在新说法上的主要收益。',
  Q06: '匹配相机与动作接口后，策略排序在留出的实物杯型上仍会保持。',
  Q07: '固定采集时长时，增加杯型比重复示范更有利于向新杯型迁移。',
  Q08: '按近期残差切换预测方式能减少急转弯时的定位误差。',
  Q09: '加入独立离桌检查后，减少的无效搬运时间多于误停消耗的时间。',
  Q10: '按场景分别验收会改变仅凭总体完成率得到的版本排序。',
};

// The registry owns cross-module composition. No imports from other content packs.
type Dependencies = Pick<ContentModule, 'experiments' | 'references' | 'nodes'>;
export function createCognition(catalog: Dependencies = {}): ContentModule {
  const sharedIds = new Set(catalog.references?.map((r) => r.id));
  const domainIds = new Set(catalog.nodes?.map((n) => n.id));
  const experiments = new Map(catalog.experiments?.map((e) => [e.id, e]));
  const experimentIds = (keys: Lab[]) => keys.map((key) => labIds[key]).filter((id) => experiments.has(id));
  const labA = experiments.get(labIds.A);
  const result =
    labA?.state === 'completed' &&
    labA.kind === 'simulation' &&
    labA.results.find((r) => r.id === 'result-a-motion-v1');
  const measured: Evidence[] = simulation.map((e) =>
    result
      ? e
      : {
          id: e.id,
          type: '模拟实验',
          locator: e.locator,
          detail: e.detail,
          verification: '未验证',
          review,
        },
  );
  // Private IDs keep the standalone pack composable even before the registry provides shared sources.
  const fallback = sharedSources.filter((r) => !sharedIds.has(r.id));
  const resolveId = (id: string) =>
    fallback.some((r) => r.id === id) ? id.replace('ref-', 'ref-cognition-') : id;
  const sourceId = (key: string) => resolveId(refId(key));
  const sourceList = [...references, ...fallback.map((r) => ({ ...r, id: resolveId(r.id) }))];
  const urls = new Map([...sourceList, ...(catalog.references ?? [])].map((r) => [r.id, r.url]));
  const nodes: NonNullable<ContentModule['nodes']> = [];
  const extensions: NonNullable<ContentModule['extensions']> = [];
  const relations: NonNullable<ContentModule['relations']> = [];
  const claims: NonNullable<ContentModule['claims']> = [];
  const questions: NonNullable<ContentModule['questions']> = [];
  const comparisons: NonNullable<ContentModule['comparisons']> = [];
  const evidence: Evidence[] = [
    ...literature.map((e) => ({ ...e, referenceIds: e.referenceIds.map(resolveId) })),
    ...measured,
  ];

  function card(
    id: string,
    name: string,
    kind: string,
    summary: string,
    extension: Omit<KnowledgeExtension, 'review'>,
  ) {
    const sections = [...(extension.sections ?? []), { heading: '复核状态', body: reviewNotice }];
    extensions.push({ nodeId: id, extension: { nameZh: name, ...extension, sections, review } });
    if (!id.startsWith('node-cognition-')) return;
    const n = nodes.length;
    nodes.push({
      id,
      title: name,
      kind,
      summary,
      status: '待核实',
      lens: 'cognition',
      x: 100 + (n % 5) * 340,
      y: 1000 + Math.floor(n / 5) * 210,
      body: sections.map((s) => s.heading + '：' + s.body).join('\n\n'),
      sources: (extension.referenceIds ?? []).map((key) => urls.get(key)!),
    });
  }
  function connect(source: string, target: string, label: string, reason: string, claimIds?: string[]) {
    relations.push({
      id: 'rel-cognition-' + source + '-to-' + target,
      source,
      target,
      label,
      reason,
      ...(claimIds ? { claimIds } : {}),
    });
  }

  for (const q of inquiries) {
    const id = nodeId(q.code);
    const key = slug(q.code);
    const rq = questionId(q.code);
    const referenceIds = q.sources.map(sourceId);
    const labs = Object.keys(q.labs) as Lab[];
    const projectId = 'ev-cognition-analysis-' + key;
    evidence.push({ id: projectId, type: '项目分析', detail: q.objection, verification: '未验证', review });
    const basis = [...q.sources.map(paperEvidence), projectId];
    if (observations[q.code]) basis.push('ev-cognition-a-' + key);
    if (q.code === 'Q02') {
      evidence.push({
        id: 'ev-cognition-displacement',
        type: '理论推导',
        verification: '未验证',
        review,
        detail:
          '旧位置与当前真值之差为速度向量乘以观测年龄。仅在匀速直行、无噪声且不用预测时，取模得 e = v × Δt，速度用毫米每秒，时间用秒。',
      });
      basis.push('ev-cognition-displacement');
    }
    const claimIds = ['claim-cognition-' + key, 'claim-cognition-test-' + key];
    claims.push(
      { id: claimIds[0], statement: q.judgment, type: '本组分析', evidenceIds: basis, review },
      { id: claimIds[1], statement: hypotheses[q.code], type: '待验证假设', evidenceIds: [], review },
    );
    if (observations[q.code]) {
      const observationId = 'claim-cognition-a-' + key;
      claims.push({
        id: observationId,
        statement: observations[q.code],
        type: '本组分析',
        evidenceIds: ['ev-cognition-a-' + key],
        review,
      });
      claimIds.push(observationId);
    }
    questions.push({
      id: rq,
      question: q.code + ' ' + q.title,
      nodeIds: [id, q.domain[0], q.ecology[0]],
      claimIds,
      review,
    });
    const sections: KnowledgeSection[] = [
      { heading: '现场问题', body: q.context },
      { heading: '为什么值得查', body: q.stakes },
      { heading: '直觉', body: q.intuition },
      { heading: '支持依据', body: q.support, referenceIds },
      { heading: '反例与限制', body: q.objection, referenceIds },
      { heading: '变量与混淆', body: q.controls },
      { heading: '待验证假设', body: hypotheses[q.code] },
      { heading: '如何检验', body: q.protocol },
    ];
    if (observations[q.code])
      sections.push({
        heading: '实验 A · 二维数值模拟',
        body:
          (q.code === 'Q06' ? 'A1 两组匀速基线。' : 'A3 转弯组，每配置 4 个种子各 120 帧，容差 20 毫米。') +
          observations[q.code],
      });
    if (q.code === 'Q08')
      sections.push({
        heading: '如何解释排序变化',
        body: '在模拟的重观测策略里，150 毫秒的额外保持时间被消掉。推理耗时更短时，直接使用更新位置的滞后也会缩小。外推仍用两次带噪观测估计速度，转向时还会有方向偏差。要区分这两种解释，需分别关闭噪声和转向再测。',
      });
    for (const lab of labs) {
      const exp = experiments.get(labIds[lab]);
      const received =
        exp?.state === 'completed' ? exp.results.filter((r) => r.id !== 'result-a-motion-v1') : [];
      const state = lab === 'A' ? '2026-12-12 模拟记录' : received.length ? '结果待复核' : '待验证';
      sections.push({
        heading: '实验 ' + lab + ' · ' + state,
        body: q.labs[lab]! + (lab === 'A' ? ' 不含实机抓放。' : ' 需核对真实样本和实验条件。'),
      });
      for (const r of received)
        sections.push({
          heading: r.recordedAt + ' · 新证据待比对',
          body: [r.conditions, r.observation, '对照原假设记录支持、反驳或证据不足，复核前保留原判断。'].join(
            ' ',
          ),
        });
    }
    sections.push({ heading: '暂时判断', body: q.judgment }, { heading: '尚未解决', body: q.open });
    const related = contrasts.filter((c) => c.question === q.code);
    card(id, q.code === 'Q02' ? '加速后能否更可靠地完成抓放？' : q.title, '研究问题', q.stakes, {
      aliases: [q.code],
      difficulty: ['Q01', 'Q10'].includes(q.code) ? '入门' : '进阶',
      minutes: 4,
      sections,
      referenceIds,
      claimIds,
      questionIds: [rq],
      experimentIds: experimentIds(labs),
      comparisonIds: related.map((c) => compareId(c.key)),
      limitations: [q.objection],
      revisionIds: (links[q.code] ?? []).map((key) => 'rev-cognition-' + key),
      nextIds: [
        ...methods.filter((m) => m.questions.includes(q.code)).map((m) => m.id),
        ...related.map((c) => 'node-cognition-compare-' + c.key),
      ],
    });
    connect(id, q.domain[0], '检查技术条件', q.domain[1], [claimIds[0]]);
    connect(id, q.ecology[0], '查找验证资源', q.ecology[1]);
  }

  for (const c of contrasts) {
    const related = [...c.related];
    if (c.key === 'learning' && domainIds.has('node-domain-reinforcement-learning'))
      related[1] = 'node-domain-reinforcement-learning';
    if (c.key === 'depth' && domainIds.has('node-domain-rgbd')) related[1] = 'node-domain-rgbd';
    const id = 'node-cognition-compare-' + c.key;
    const claimId = 'claim-cognition-compare-' + c.key;
    const sections = (Object.keys(axes) as (keyof typeof axes)[]).map((key) => ({
      heading: axes[key],
      body: c[key],
    }));
    const reason = 'ev-cognition-compare-' + c.key;
    evidence.push({
      id: reason,
      type: '项目分析',
      detail: c.failure + c.evaluate,
      verification: '未验证',
      review,
    });
    claims.push({
      id: claimId,
      statement: c.choice + c.reconsider,
      type: '本组分析',
      evidenceIds: [...c.sources.map(paperEvidence), reason],
      review,
    });
    comparisons.push({
      id: compareId(c.key),
      title: c.title,
      nodeIds: related,
      criteria: sections.map((s) => s.heading + '｜' + s.body),
      claimIds: [claimId],
      review,
    });
    card(id, c.title, '对比分析', c.goal, {
      sections,
      difficulty: '进阶',
      minutes: 3,
      referenceIds: c.sources.map(sourceId),
      claimIds: [claimId],
      questionIds: [questionId(c.question)],
      comparisonIds: [compareId(c.key)],
      nextIds: related,
      limitations: [c.reconsider],
      principle: c.mechanism,
      applications: [c.fit],
    });
    connect(nodeId(c.question), id, '比较方案', c.goal, [claimId]);
    for (const target of related) connect(id, target, '核对实现条件', c.fit);
  }

  for (const m of methods) {
    card(m.id, m.name, '研究方法', m.problem, {
      difficulty: '入门',
      minutes: 2,
      limitations: [m.limit],
      referenceIds: m.sources.map(sourceId),
      questionIds: m.questions.map(questionId),
      experimentIds: experimentIds(m.labs),
      nextIds: m.questions.map(nodeId),
      sections: [
        { heading: '从案例出发', body: m.problem },
        { heading: '操作步骤', body: m.practice },
        { heading: '如何验收', body: m.artifact },
        { heading: '适用边界', body: m.limit },
      ],
    });
    for (const code of m.questions) {
      if (code === 'Q02' && ['comparison', 'experiment'].includes(m.id)) continue; // r10, r11
      connect(nodeId(code), m.id, '应用' + m.name, m.practice);
    }
  }

  const legacy: [string, string, string, string, string][] = [
    [
      'infra-speed-question',
      '观测到执行的分段计时',
      'Q02',
      '从曝光开始，给每帧附请求号，记录出队、推理完成、首条相关动作生效的时刻。比较各段与总时延的分布，再回到 Q02 核对放稳率。',
      '各阶段 P95 可能来自不同回合，不能直接相加。',
    ],
    [
      'infra-batch-question',
      '批处理与过期帧',
      'Q02',
      '给批处理设置多档最长等待。逐帧统计过期比例和每秒完成请求数，再以相同工作负载比较。',
      '多路吞吐改善不能推断单台设备的动作更新更及时。',
    ],
    [
      'infra-budget-question',
      '部署预算与模型取舍',
      'Q03',
      '对每种策略记录加载峰值、持续运行时的温度、内存与实际动作更新间隔。把退出和超时计入测试。',
      '短时推理未超预算不能代表长期运行。',
    ],
    [
      'app-requirements',
      '任务验收约定',
      'Q10',
      '开始前由任务方确认哪只杯子、盘沿是否算界内、何时观察稳定、能否人工扶正。保留判据版本。',
      '若中途改判，需按新旧规则分别重算全部回合。',
    ],
    [
      'app-evidence-update',
      '研究判断如何修订',
      'Q10',
      '从原记录定位问题，写出原判断和新证据，保留推翻它的样本。追加带日期的记录，列出影响范围、仍缺的证据和下一步。',
      '同一天的回查按实际回查日期登记，旧提交时间仅用于定位旧版本。',
    ],
  ];
  for (const [id, name, code, body, limit] of legacy) {
    card(id, name, '研究方法', body, {
      difficulty: '进阶',
      minutes: 2,
      questionIds: [questionId(code)],
      nextIds: [nodeId(code)],
      limitations: [limit],
      sections: [
        { heading: name, body },
        { heading: '注意', body: limit },
      ],
      ...(id === 'infra-speed-question'
        ? { experimentIds: experimentIds(['A', 'C']), revisionIds: ['rev-cognition-timing'] }
        : {}),
      ...(id === 'app-evidence-update'
        ? { revisionIds: [...new Set(Object.values(links).flat())].map((k) => 'rev-cognition-' + k) }
        : {}),
    });
    if (id !== 'infra-speed-question') connect(id, nodeId(code), '约束判断', limit);
  }
  for (const [a, b, label, why] of [
    ['Q01', 'Q04', '补足几何', '选对实例后，检查从像素到接触点还缺哪些距离条件。'],
    ['Q01', 'Q09', '定位首次失败', '抓后核验杯子是否随夹爪一起离开桌面。'],
    ['Q04', 'Q05', '选择接口', '显式输出空间坐标还是交给策略学习，取决于可获得的几何监督。'],
    ['Q05', 'Q03', '核算模型成本', '指令泛化的收益要和持续控制所需的资源一起核算。'],
    ['Q03', 'Q07', '排查数据混淆', '模型性能差异也可能来自训练样本覆盖。'],
    ['Q02', 'Q08', '检查预测补偿', '等待改变旧位置的有效期，也会改变外推误差。'],
    ['Q08', 'Q09', '识别观测失效', '短暂遮挡时须区分失去跟踪和抓取失败。'],
    ['Q09', 'Q10', '计算恢复代价', '记录重试和接管，避免只按最终画面计分。'],
    ['Q10', 'Q06', '限制外推', '先核对仿真与实物能否用同一成功判据。'],
  ])
    connect(nodeId(a), nodeId(b), label, why);
  return { nodes, relations, extensions, questions, comparisons, claims, evidence, references: sourceList };
}

export default createCognition();
