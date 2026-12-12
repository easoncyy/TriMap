import { z } from 'zod';

export const groups = {
  normal: '正常',
  'light-occlusion': '轻度遮挡',
  'heavy-occlusion': '重度遮挡',
  'low-light': '弱光',
  cluttered: '杂乱背景',
};
const rate = z.number().min(0).max(1).nullable();
const count = z.number().int().nonnegative();
const metrics = z.object({
  images: count.positive(),
  samples: count.positive(),
  tp: count,
  fp: count,
  fn: count,
  recall: rate,
  confidence: rate,
  centerPx: z.number().nonnegative().nullable(),
  meanMs: z.number().nonnegative(),
  p50Ms: z.number().nonnegative(),
  p95Ms: z.number().nonnegative(),
  memoryMiB: z.number().nonnegative().nullable(),
});
export const detectionSchema = z
  .object({
    version: z.literal(1),
    kind: z.enum(['fixture', 'photos']),
    device: z.enum(['cpu', 'cuda', 'mps']),
    model: z.literal('FasterRCNN_MobileNet_V3_Large_320_FPN_Weights.COCO_V1'),
    score: z.literal(0.5),
    iou: z.literal(0.5),
    precision: z.literal('FP32'),
    batch: z.literal(1),
    warmup: count.positive(),
    repeats: count.min(2),
    sha256: z.literal('907ea3f91ff92242bc1baea8049276a3e76bca48ce7560bd268cc029f37977b5'),
    memoryType: z.enum(['max sampled RSS', 'max sampled tensor allocation']),
    groups: z
      .array(metrics.extend({ group: z.enum(Object.keys(groups) as (keyof typeof groups)[]) }))
      .length(5),
    sizes: z.array(metrics.extend({ size: count })).length(4),
  })
  .refine(
    (r) =>
      new Set(r.groups.map((g) => g.group)).size === 5 &&
      r.sizes.every(
        (row, i) =>
          row.size === [320, 480, 640, 960][i] && row.images === r.groups.reduce((n, g) => n + g.images, 0),
      ) &&
      [...r.groups, ...r.sizes].every(
        (row) =>
          row.samples === row.images * r.repeats &&
          row.p95Ms >= row.p50Ms &&
          (row.tp + row.fn === 0
            ? row.recall === null
            : row.recall !== null && Math.abs(row.recall - row.tp / (row.tp + row.fn)) < 1e-8),
      ),
  );
export type DetectionReport = z.infer<typeof detectionSchema>;
