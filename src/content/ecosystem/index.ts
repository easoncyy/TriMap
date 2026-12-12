import type { ContentModule, KnowledgeExtension, KnowledgeNode, KnowledgeSection } from '../../lib/model.ts';
import { paperNotes } from './cards.ts';
import { resources } from './resources.ts';
import { captions, urls } from './legacy.ts';
import { relations, laboratoryLinks } from './relations.ts';

export { getEcosystemNavigation } from './navigation.ts';
export { getPaperCards, paperNotes } from './cards.ts';
export { ecosystemLinks, paperLinks, laboratoryLinks } from './relations.ts';
export { timeline, timelineLinks } from './timeline.ts';

const review = '待作者复核';
const nodes: KnowledgeNode[] = [];
const extensions: { nodeId: string; extension: KnowledgeExtension }[] = [];
function register(
  id: string,
  title: string,
  kind: string,
  summary: string,
  extension: KnowledgeExtension & Required<Pick<KnowledgeExtension, 'sections' | 'referenceIds'>>,
  existing = false,
) {
  if (!existing) {
    const index = nodes.length;
    nodes.push({
      id,
      title,
      kind,
      summary,
      lens: 'ecology',
      status: '待核实',
      body: extension.sections.map((s) => s.heading + '\n' + s.body).join('\n\n'),
      sources: extension.referenceIds.map((key) => urls[key]),
      x: 1100 + (index % 6) * 340,
      y: 120 + Math.floor(index / 6) * 275,
    });
  }
  extensions.push({ nodeId: id, extension });
}

const practice: Record<string, string> = {
  detr: '从 Model Zoo 选基础骨干，对照 Evaluation 核对验证划分和输出框。',
  clip: '按 Zero-Shot Prediction 示例替换候选短语，同时保留原图、模板与所有候选得分。',
  'grounding-dino': '检查输入短语分隔符与框、词两个阈值，保留筛选前后的候选。',
  sam: '从 Model Checkpoints 选择骨干，使用同一张图比较点提示和框提示。',
  act: '在 Example Usages 中区分脚本示教生成、训练和评测，先读 sim_transfer_cube_scripted。',
  diffusion: '先查仿真复现配置、训练种子和检查点选择，再对齐输入视角。',
  openvla: '查模型卡中的动作反归一化选项，再核对仓库 LIBERO 评测依赖和权重。',
  pi0: '从 openpi 的 Model Checkpoints 找到 pi0_base，确认目标平台的输入变换与动作单位。',
};

for (const p of paperNotes) {
  const primary = [p.referenceId];
  const code = p.key === 'openvla' ? [p.codeId, 'ref-openvla-model'] : [p.codeId];
  const related = p.related.map((key) => 'ref-' + key);
  const sections: KnowledgeSection[] = [
    { heading: '论文与阅读范围', body: captions[p.referenceId], referenceIds: primary },
    { heading: '研究背景与问题', body: p.background + p.problem, referenceIds: primary },
    { heading: '方法原理', body: p.principle, referenceIds: primary },
    { heading: '关键改动', body: p.innovation, referenceIds: primary },
    { heading: '实验条件', body: p.conditions, referenceIds: primary },
    { heading: '原文结果与定位', body: p.result + '\n' + p.locator, referenceIds: primary },
    { heading: '结论边界', body: p.limitations, referenceIds: primary },
    { heading: '桌面抓放分析（待作者复核）', body: p.tabletop, referenceIds: primary },
    { heading: '相关研究', body: p.connections, referenceIds: [...primary, ...related] },
    { heading: '实践入口', body: practice[p.key], referenceIds: code },
    ...laboratoryLinks
      .filter((l) => l.source === p.nodeId)
      .map((l) => ({
        heading: '实验室关联建议 · ' + l.target,
        body: l.reason,
        referenceIds: l.referenceIds,
      })),
    { heading: '可以继续检验的问题', body: p.question },
  ];
  register(p.nodeId, p.key === 'diffusion' ? 'Diffusion Policy · 动作扩散' : p.method, '论文与方法', p.problem, {
    review,
    difficulty: '深入',
    minutes: 4,
    principle: p.principle,
    sections,
    limitations: [p.limitations],
    referenceIds: [...primary, ...code, ...related],
    claimIds: ['claim-ecosystem-' + p.key],
    questionIds: ['rq-ecosystem-' + p.key],
  });
}

for (const r of resources) {
  register(
    r.id,
    r.title,
    r.kind,
    r.summary,
    {
      review,
      difficulty: '进阶',
      minutes: 2,
      referenceIds: r.referenceIds,
      limitations: [r.limit],
      sections: [
        { heading: '研究用途', body: r.summary, referenceIds: r.referenceIds },
        { heading: '从哪里开始', body: r.practice, referenceIds: r.referenceIds },
        { heading: '适用边界', body: r.limit },
      ],
    },
    r.existing,
  );
}

const ecosystem = {
  nodes,
  extensions,
  relations,
  claims: paperNotes.map((p) => ({
    id: 'claim-ecosystem-' + p.key,
    type: '文献结论',
    statement: p.result,
    evidenceIds: ['ev-ecosystem-' + p.key],
    review,
  })),
  evidence: paperNotes.map((p) => ({
    id: 'ev-ecosystem-' + p.key,
    type: '文献',
    detail: p.conditions + p.result,
    locator: p.locator,
    referenceIds: [p.referenceId],
    verification: '未验证',
    review,
  })),
  questions: paperNotes.map((p) => ({
    id: 'rq-ecosystem-' + p.key,
    question: p.question,
    nodeIds: [p.nodeId],
    claimIds: ['claim-ecosystem-' + p.key],
    review,
  })),
} satisfies ContentModule;

// Supervisor 合入实验模块后，可传入其 catalog，按实际存在的 ID 激活跳转。
export function withLaboratory(experiments: { id: string }[]): ContentModule {
  const registered = new Set(experiments.map((e) => e.id));
  return {
    ...ecosystem,
    extensions: extensions.map((item) => {
      const experimentIds = laboratoryLinks
        .filter((l) => l.source === item.nodeId && registered.has(l.target))
        .map((l) => l.target);
      return experimentIds.length ? { ...item, extension: { ...item.extension, experimentIds } } : item;
    }),
  };
}

export default ecosystem;
