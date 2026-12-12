import type {
  ContentModule,
  KnowledgeExtension,
  KnowledgeNode,
  KnowledgeSection,
  Reference,
} from '../../lib/model.ts';
import { cards, domainIds, isDomain, type DomainId, type Card } from './cards.ts';
import { claims, claimsFor, evidence, review } from './evidence.ts';
import { sources, references } from './sources.ts';
import { relations } from './relations.ts';
import { diagrams } from './diagrams.ts';

export { diagrams, geometryExample, timingExample } from './diagrams.ts';
export { shared } from './sources.ts';

const aliases: Partial<Record<DomainId, string[]>> = {
  vision: ['具身视觉', '视觉感知'],
  feedback: ['开环控制', '闭环控制', '感知—决策—行动'],
  'node-domain-visual-encoder': ['CNN', 'ViT', 'Vision Transformer', '视觉特征表示'],
  'node-domain-rgbd': ['RGB-D'],
  'node-domain-camera-calibration': ['相机内参', '相机外参'],
  'node-domain-frame-transform': ['误差传播', '坐标变换'],
  'vision-object-pose-6d': ['6D 位姿估计', '空间关系理解'],
  'vision-object-detection': ['遮挡鲁棒性'],
  'vision-visuomotor-policy': ['Diffusion Policy', '动作生成'],
  'node-domain-vlm': ['VLM', '图文对齐'],
  'vision-vla': ['VLA'],
  'vision-imitation-learning': ['分布偏移', '行为克隆'],
  'vision-failure-detection': ['异常检测'],
  'vision-action-correction': ['失败恢复'],
  'infra-stack': ['边缘部署', '云端部署'],
  'infra-scheduling': ['吞吐量', '动态批处理'],
  'infra-jitter': ['实时调度'],
  'infra-async': ['动作队列'],
};

// 阅读顺序可逆着知识关系走。优先串起入口与几何链路，保持原有关系方向。
const paths: Partial<Record<DomainId, DomainId[]>> = {
  task: ['vision', 'vision-grasp-pose', 'feedback', 'infra-benchmark'],
  vision: ['vision-object-detection', 'vision-instance-segmentation', 'vision-depth-estimation'],
  feedback: ['vision-visual-servoing', 'vision-action-correction', 'node-domain-action-chunking'],
  course: ['vision', 'node-domain-camera-calibration'],
  'node-domain-rgbd': ['vision-point-cloud-processing', 'vision-object-pose-6d'],
  'vision-visual-feedback': ['vision-visual-servoing', 'vision-failure-detection'],
  'vision-failure-detection': ['vision-action-correction', 'app-handover'],
  'infra-stack': ['infra-e2e', 'infra-memory', 'infra-async'],
  'app-specialized-training': ['app-data-coverage', 'vision-imitation-learning', 'vision-vla'],
};

// 每行含三列才会被阅读器识别为表格，图意单列，避免在序列化时丢失。
function diagramSections(id: DomainId): KnowledgeSection[] {
  const diagram = diagrams.find((d) => d.anchor === id);
  if (!diagram) return [];
  const labels = new Map(diagram.steps.map((s) => [s.id, s.label]));
  const rows = diagram.arrows.map(([a, b, note]) => [labels.get(a), note, labels.get(b)].join('|'));
  return [
    { heading: '读图提示', body: diagram.alt },
    { heading: diagram.title, body: ['起点|条件或传递量|去向', ...rows].join('\n') },
  ];
}

function expand(id: DomainId, registered: Set<string>): KnowledgeExtension {
  const card: Card = cards[id];
  const refs = card.refs.map((key) => sources[key]);
  const referenceIds = refs.map((r) => r.id).filter((key) => registered.has(key));
  const links = relations.filter((r) => r.source === id || r.target === id);
  const nextIds =
    paths[id] ??
    links
      .map((r) => (r.source === id ? r.target : r.source))
      .filter(isDomain)
      .slice(0, 3);
  const prerequisiteIds = links.filter((r) => r.label === '前置知识' && r.target === id).map((r) => r.source);
  // 阅读器会单独显示输入输出、原理、案例、边界、问题和参考资料。
  const sections: KnowledgeSection[] = [
    ...(id.startsWith('node-domain-') ? [] : [{ heading: '一句话理解', body: card.summary }]),
    { heading: '概念与动机', body: card.definition + '\n' + card.why },
    { heading: '输入与输出', body: card.io },
    { heading: '代表方法', body: card.methods },
    ...diagramSections(id),
    { heading: '可能怎样失败', body: card.failure },
    { heading: '如何验证', body: card.evaluation },
    {
      heading: '关联线索',
      body: links
        .slice(0, 2)
        .map((r) => {
          const peer = r.source === id ? r.target : r.source;
          return (isDomain(peer) ? cards[peer].title : r.label) + ' · ' + r.reason;
        })
        .join('\n'),
    },
    {
      heading: '来源与定位',
      body: refs
        .map((r) => r.title + ' · ' + r.locator + (registered.has(r.id) ? '' : '\n' + r.url))
        .join('\n'),
    },
  ];
  const words = [
    card.summary,
    card.definition,
    card.why,
    card.io,
    card.principle,
    card.methods,
    card.use,
    card.failure,
    card.limits,
    card.evaluation,
    card.question,
  ].join('').length;
  return {
    nameZh: card.title,
    nameEn: card.en,
    aliases: aliases[id] ?? [],
    review,
    difficulty: card.level,
    minutes: Math.ceil(words / 220),
    sections,
    inputs: [card.input],
    outputs: [card.output],
    principle: card.principle,
    applications: [card.use],
    limitations: [card.limits],
    referenceIds,
    nextIds,
    prerequisiteIds,
    claimIds: claimsFor(id),
    questionIds: ['rq-domain-' + id],
  };
}

// 集成时由注册入口传入已登记的公共和认知参考文献。独立分支不产生悬空 ID，
// 也不重建其他目录的实体。正文保留其出处，专属文献始终随模块登记。
export function createDomainModule(sharedReferences: Pick<Reference, 'id'>[] = []) {
  const registered = new Set([...references, ...sharedReferences].map((r) => r.id));
  const extensions = domainIds.map((nodeId) => ({ nodeId, extension: expand(nodeId, registered) }));
  const nodes: KnowledgeNode[] = extensions
    .filter((row) => row.nodeId.startsWith('node-domain-'))
    .map(({ nodeId }, i) => {
      const card = cards[nodeId];
      return {
        id: nodeId,
        title: card.title,
        lens: 'domain',
        kind: '技术知识',
        status: '待核实',
        summary: card.summary,
        body: [
          card.en,
          card.definition,
          card.why,
          card.io,
          card.principle,
          card.methods,
          card.use,
          card.failure,
          card.limits,
          card.evaluation,
          card.question,
          '教学分析，待作者复核。',
        ].join('\n\n'),
        sources: card.refs.map((key) => sources[key].url),
        x: 110 + 360 * (i % 5),
        y: 1520 + 300 * Math.floor(i / 5),
      };
    });
  const questions = domainIds.map((id) => ({
    id: 'rq-domain-' + id,
    question: cards[id].question,
    nodeIds: [id],
    claimIds: claimsFor(id),
    review,
  }));
  return { nodes, extensions, relations, references, evidence, claims, questions } satisfies ContentModule;
}

export default createDomainModule();
