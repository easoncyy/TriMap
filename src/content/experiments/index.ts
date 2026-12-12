import type { ContentModule, Experiment } from '../contract.ts';
const review = '待作者复核' as const;
export const ids = { A: 'exp-a', B: 'exp-b', C: 'exp-c' } as const;
const experiments: Experiment[] = [
  {
    id: ids.A,
    title: '延迟与运动目标误差',
    nodeIds: ['latency', 'feedback', 'experiment'],
    protocol:
      '配对重放四条二维轨迹，比较历史位置、匀速外推、周期重观测及二者组合。以毫米统计误差与阈值内比例。',
    kind: 'simulation' as const,
    state: 'completed' as const,
    review,
    results: [
      {
        id: 'result-a-motion-v1',
        recordedAt: '2026-12-12',
        review,
        conditions:
          '每种配置 4 个种子，每条轨迹 120 帧。转弯组平均速率 200 mm/s，单轴噪声 ±2 mm，允许误差 20 mm。',
        observation:
          '两组匀速基线与理论误差的最大偏差小于 10⁻⁹ mm。转弯组的匀速外推在 70 和 15 ms 推理延迟下分别有 63.3% 和 88.1% 的帧落在阈值内。未测机器人抓放。',
        artifacts: [
          {
            type: 'chart' as const,
            src: '/experiments/a/comparison.svg',
            alt: '四策略误差对照',
            credit: 'TriMap 数值模拟',
          },
          {
            type: 'data' as const,
            src: '/experiments/a/raw.csv',
            alt: '逐帧记录',
            credit: 'TriMap 数值模拟',
          },
          {
            type: 'data' as const,
            src: '/experiments/a/summary.json',
            alt: '配置与统计',
            credit: 'TriMap 数值模拟',
          },
        ],
      },
    ],
  },
  {
    id: ids.B,
    title: '遮挡与光照对杯子检测的影响',
    nodeIds: ['vision', 'experiment'],
    protocol: '五组照片每组建议至少 10 张。固定 640 px 输入，按置信度匹配杯子框，统计漏检、误检和定位误差。',
    kind: 'code' as const,
    state: 'planned' as const,
    results: [],
    review,
  },
  {
    id: ids.C,
    title: '输入分辨率与推理性能',
    nodeIds: ['vision', 'latency', 'experiment'],
    protocol:
      '复用 B 的照片与模型，比较 320、480、640、960 px 输入。逐档预热并同步计时，报告延迟、召回、定位与内存。',
    kind: 'code' as const,
    state: 'planned' as const,
    results: [],
    review,
  },
];
export default {
  experiments,
  evidence: [
    {
      id: 'ev-a-motion-v1',
      type: '模拟实验',
      verification: '模拟已验证',
      resultId: 'result-a-motion-v1',
      detail: 'A1 在无噪声、直线、无外推时核对位移公式。A3 按种子与帧号配对，只记录位置误差。',
      locator: 'summary.json 中的 A1、A1-fast 和 A3-*，逐帧数据见 raw.csv',
      review,
    },
  ],
} satisfies ContentModule;
