import type { DomainId } from './cards.ts';

// 边描述传递的量或分支条件。锚点可跳回知识卡，局部编号只在图内使用。
type Diagram = {
  title: string;
  alt: string;
  anchor: DomainId;
  steps: { id: string; label: string; nodeId: DomainId }[];
  arrows: [from: string, to: string, annotation: string][];
};

export const diagrams: Diagram[] = [
  {
    anchor: 'task',
    title: '从选杯到撤手',
    alt: '识别后先验证夹持，再带杯搬运和撤手复查。夹空后先检查重试预算，允许重试才重新定位，否则退出自主流程。',
    steps: [
      { id: 'see', label: '选定红杯', nodeId: 'vision' },
      { id: 'lift', label: '夹紧并试提', nodeId: 'vision-grasp-pose' },
      { id: 'move', label: '带杯越过盘沿', nodeId: 'node-domain-motion-planning' },
      { id: 'verify', label: '松手撤离后复查', nodeId: 'app-boundary' },
      { id: 'recover', label: '检查剩余预算', nodeId: 'vision-action-correction' },
      { id: 'stop', label: '退出自主流程', nodeId: 'app-handover' },
    ],
    arrows: [
      ['see', 'lift', '目标唯一且接近可行'],
      ['lift', 'move', '杯底离桌且相对手指稳定'],
      ['move', 'verify', '杯底已接触内底'],
      ['lift', 'recover', '夹空或无法确认'],
      ['recover', 'see', '允许重试并重新观察'],
      ['recover', 'stop', '无法恢复或预算耗尽'],
    ],
  },
  {
    anchor: 'node-domain-frame-transform',
    title: '从杯壁像素到基座落点',
    alt: '相机内参确定视线，配准的轴向深度确定射线上的点，拍摄时刻的外参将点变换到基座系。',
    steps: [
      { id: 'pixel', label: '去畸变像素 (u,v)', nodeId: 'node-domain-camera-calibration' },
      { id: 'depth', label: '配准深度 Z', nodeId: 'node-domain-rgbd' },
      { id: 'camera', label: '相机系点 p_C', nodeId: 'vision-point-cloud-processing' },
      { id: 'base', label: '基座系点 p_B', nodeId: 'node-domain-frame-transform' },
    ],
    arrows: [
      ['pixel', 'camera', '视线 ((u−cₓ)/fₓ, (v−cᵧ)/fᵧ, 1)'],
      ['depth', 'camera', '乘以同像素的 Z，单位为米'],
      ['camera', 'base', 'p_B = R_BC p_C + t_BC'],
    ],
  },
  {
    anchor: 'infra-async',
    title: '预测与执行并行时的两条时间线',
    alt: '预测端从新帧生成未来命令，执行端同时消耗旧块。两者按执行步号合并，过期的步不能从头执行。',
    steps: [
      { id: 'frame', label: '曝光与帧号', nodeId: 'infra-e2e' },
      { id: 'predict', label: '预测未来 H 步', nodeId: 'node-domain-action-chunking' },
      { id: 'queue', label: '按步号更新队列', nodeId: 'infra-async' },
      { id: 'act', label: '采纳下一条命令', nodeId: 'feedback' },
    ],
    arrows: [
      ['frame', 'predict', '带时标的观测'],
      ['predict', 'queue', '仅保留有效未来步'],
      ['queue', 'act', '每个控制周期消费一步'],
      ['act', 'queue', '回报已执行步号'],
      ['act', 'frame', '下一帧检查实际偏差'],
    ],
  },
];

export const geometryExample = {
  fxPx: 600,
  offsetPx: 60,
  zM: 0.5,
  cropPx: 24,
  deltaUPx: 2,
  deltaZM: 0.01,
  kind: '理论推导',
  review: '待作者复核',
} as const;

export const timingExample = {
  periodMs: 50,
  horizon: 10,
  prefix: 2,
  remaining: 4,
  arrivalMs: 230,
  kind: '理论推导',
  review: '待作者复核',
} as const;
