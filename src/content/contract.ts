import { z } from 'zod';
import type { KnowledgeNode, Relation } from '../lib/model.ts';

const text = z.string().regex(/\S/);
const ids = z.array(text);
const link = z.url({ protocol: /^https?$/ });
const review = z.enum(['待作者复核', '作者已复核']);
const medium = z.strictObject({
  type: z.enum(['image', 'chart', 'audio', 'video', 'data']),
  src: z.union([link, text.regex(/^\/(?!\/)[^\\]+$/)]),
  alt: text,
  credit: text,
});
const section = z.strictObject({
  heading: text,
  body: text,
  referenceIds: ids.optional(),
  media: z.array(medium).optional(),
});
const reference = z.strictObject({
  id: text,
  title: text,
  url: link,
  type: z.enum(['paper', 'official', 'code', 'dataset', 'other']),
  authors: ids.optional(),
  year: z.number().int().optional(),
  doi: text.optional(),
  reading: z.enum(['未核对', '来源已核对', '摘要已阅读', '全文已阅读']),
});
const evidence = z.strictObject({
  id: text,
  type: z.enum(['文献', '项目分析', '理论推导', '代码运行', '模拟实验', '真实测量']),
  detail: text,
  referenceIds: ids.optional(),
  locator: text.optional(),
  resultId: text.optional(),
  verification: z.enum(['未验证', '代码已运行', '模拟已验证', '真实设备已验证']),
  review,
});
const claim = z.strictObject({
  id: text,
  statement: text,
  type: z.enum(['文献结论', '本组分析', '待验证假设']),
  evidenceIds: ids,
  review,
});
const result = z.strictObject({
  id: text,
  recordedAt: z.iso.date(),
  observation: text,
  conditions: text,
  artifacts: z.array(medium).min(1),
  review,
});
const experiment = z.strictObject({
  id: text,
  title: text,
  nodeIds: ids.min(1),
  protocol: text,
  kind: z.enum(['code', 'simulation', 'device']),
  state: z.enum(['planned', 'running', 'completed']),
  results: z.array(result),
  review,
});
const question = z.strictObject({ id: text, question: text, nodeIds: ids.min(1), claimIds: ids, review });
const comparison = z.strictObject({
  id: text,
  title: text,
  nodeIds: ids.min(2),
  criteria: ids.min(1),
  claimIds: ids,
  review,
});
const step = z.strictObject({
  id: text,
  nodeId: text,
  goal: text,
  experimentId: text.optional(),
  relationId: text.optional(),
});
const journey = z.strictObject({ id: text, title: text, steps: z.array(step).min(1) });
const revision = z.strictObject({
  id: text,
  date: z.iso.date(),
  nodeIds: ids.min(1),
  reason: text,
  evidenceIds: ids,
  reflection: text,
  next: text,
  review,
});
export const extensionSchema = z.strictObject({
  nameZh: text.optional(),
  nameEn: text.optional(),
  aliases: ids.optional(),
  difficulty: z.enum(['入门', '进阶', '深入']).optional(),
  minutes: z.number().int().positive().optional(),
  sections: z.array(section).optional(),
  inputs: ids.optional(),
  outputs: ids.optional(),
  principle: text.optional(),
  applications: ids.optional(),
  limitations: ids.optional(),
  media: z.array(medium).optional(),
  prerequisiteIds: ids.optional(),
  nextIds: ids.optional(),
  referenceIds: ids.optional(),
  claimIds: ids.optional(),
  experimentIds: ids.optional(),
  questionIds: ids.optional(),
  journeyIds: ids.optional(),
  comparisonIds: ids.optional(),
  revisionIds: ids.optional(),
  review,
});
export const catalogSchema = z.strictObject({
  references: z.array(reference),
  claims: z.array(claim),
  evidence: z.array(evidence),
  experiments: z.array(experiment),
  questions: z.array(question),
  comparisons: z.array(comparison),
  journeys: z.array(journey),
  history: z.array(revision),
});
export type KnowledgeSection = z.infer<typeof section>;
export type KnowledgeExtension = z.infer<typeof extensionSchema>;
export type Reference = z.infer<typeof reference>;
export type Claim = z.infer<typeof claim>;
export type Evidence = z.infer<typeof evidence>;
export type Experiment = z.infer<typeof experiment>;
export type ExperimentResult = z.infer<typeof result>;
export type ResearchQuestion = z.infer<typeof question>;
export type Comparison = z.infer<typeof comparison>;
export type LearningJourney = z.infer<typeof journey>;
export type JourneyStep = z.infer<typeof step>;
export type ResearchRevision = z.infer<typeof revision>;
export type Catalog = z.infer<typeof catalogSchema>;
export type ContentModule = Partial<Catalog> & {
  nodes?: KnowledgeNode[];
  relations?: Relation[];
  extensions?: { nodeId: string; extension: KnowledgeExtension }[];
};
