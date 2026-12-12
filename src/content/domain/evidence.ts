import type { Claim, Evidence } from '../contract.ts';
import type { DomainId } from './cards.ts';
import { sources, type SourceKey } from './sources.ts';

type Finding = {
  node: DomainId;
  statement: string;
  type: '文献' | '理论推导' | '项目分析';
  detail: string;
  source: SourceKey;
};

const findings: Finding[] = [
  {
    node: 'task',
    type: '项目分析',
    source: 'pick',
    statement: '仅凭正确的类别与检测框无法判定放置成功。',
    detail:
      '同一张初始图对应两种可能结局，杯子随手抬起或留在原地。要区分它们，需要试提之后的观测。该反例是任务分析。',
  },
  {
    node: 'vision-depth-estimation',
    type: '文献',
    source: 'depth',
    statement: 'Depth Anything V2 的基础预测与米制微调输出必须区分。',
    detail: '原文指出模型预测仿射不变的逆深度，另用米制深度微调基础模型。不能据此保证当前杯壁的测距精度。',
  },
  {
    node: 'node-domain-frame-transform',
    type: '理论推导',
    source: 'projection',
    statement: '视线离主点越远，固定深度偏差对横坐标的影响幅值越大。',
    detail:
      '固定像素与内参时，X 对 Z 的偏导为 (u−cₓ)/fₓ。这里比较的是横向距离的绝对误差，未计入姿态及标定误差。',
  },
  {
    node: 'feedback',
    type: '理论推导',
    source: 'servo',
    statement: '无延迟的一维增量模型可用误差倍率判断收敛。',
    detail:
      '固定参考且下步位置等于当前值加命令位移时，eₖ=(1−g)ᵏe₀。任意初值下收敛到零要求 |1−g|<1。这是教学推导，不是论文的实机增益。',
  },
  {
    node: 'vision-visual-servoing',
    type: '文献',
    source: 'servo',
    statement: '点特征的图像式视觉伺服仍可能需要深度估计。',
    detail: '教程中点特征交互矩阵的平移项含有 Z 的倒数。对图像误差做反馈不代表控制律与距离无关。',
  },
  {
    node: 'vision-grasp-pose',
    type: '文献',
    source: 'grasp',
    statement: 'Contact-GraspNet 从场景深度观测生成六自由度平行夹爪候选。',
    detail: '研究讨论杂乱场景的候选生成，不能用模型的候选分数替代带杯避障和撤手后的结果。',
  },
  {
    node: 'infra-e2e',
    type: '理论推导',
    source: 'ros',
    statement: '在匀速且不补偿的简化条件下，位置滞后随观测年龄线性增长。',
    detail:
      '设 x(t)=x₀+vt，沿用旧位置时 x(t₁)−x(t₀)=v(t₁−t₀)。速度与时差用同一参考系和时钟表示。示例数值为假设。',
  },
  {
    node: 'infra-async',
    type: '理论推导',
    source: 'actGuide',
    statement: '已有动作覆盖时长小于新块可用前的等待时长时，连续消费将出现空档。',
    detail:
      '按固定步长消耗 n 个完整命令，若无备用，空档为 max(0, 等待时长−nΔt)。队列充足也不能说明动作仍符合当前杯位。',
  },
  {
    node: 'infra-scheduling',
    type: '文献',
    source: 'batch',
    statement: '动态批处理可以为凑批而推迟发送请求。',
    detail: 'Triton 文档给出可配置的批次等待上限。该参数约束凑批等待，未包含模型执行与机器人侧队列。',
  },
];

export const review = '待作者复核' as const;
export const evidence: Evidence[] = findings.map(({ node, type, detail, source }) => ({
  id: 'ev-domain-' + node,
  type,
  detail,
  referenceIds: [sources[source].id],
  locator: sources[source].locator,
  verification: '未验证',
  review,
}));
export const claims: Claim[] = findings.map(({ node, statement, type }) => ({
  id: 'claim-domain-' + node,
  statement,
  type: type === '文献' ? '文献结论' : '本组分析',
  evidenceIds: ['ev-domain-' + node],
  review,
}));
export function claimsFor(id: DomainId) {
  return claims.filter((c) => c.id === 'claim-domain-' + id).map((c) => c.id);
}
