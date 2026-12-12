import type { ContentModule } from '../contract.ts';

// Dates describe this review of the artefacts. They are not backdated to the cited commits.
type Entry = {
  id: string;
  date: string;
  question: string;
  before: string;
  issue: string;
  change: string;
  reason: string;
  basis: string;
  judgment: string;
  unresolved: string;
  next: string;
  nodeIds: string[];
  experimentIds: string[];
  evidenceIds: string[];
};

export const researchRecords: Entry[] = [
  {
    id: 'rev-cognition-feedback',
    date: '2026-12-12',
    question: 'Q01 · 凭什么说机器人真的抓住了杯子？',
    before: '7911e13 已将视觉卡接入种子，检测与任务评测之间已有关系。旧实验卡主要列出将来要保存的字段。',
    issue: '课程互评指出缺少小组自己的观察和观点形成过程。能找到检测论文，仍看不出哪个现象会让项目改变判断。',
    change:
      '把选杯、离桌、搬运和释放拆开，在 Q01 加入人工框替换对照，Q09 要求保留首次失效帧。是否有亲历案例留给作者确认。',
    reason: '若人工框也抓空，继续堆检测样本就未必能解决问题。保存这种反例，下一次修改才有可核对的理由。',
    basis:
      '本轮任务提供的课程互评摘要。7911e13 的 src/lib/seed.ts 与 vision-rel-detection-evaluation。Mask R-CNN 与 GG-CNN 的摘要分别描述实例掩膜和抓姿估计。',
    judgment: '可以区分“选错”和“选对后失败”。现有材料不能估计哪种失败在目标桌面场景中更常见。',
    unresolved: '缺少同一回合的独立抓取标签。实验 B 尚待正式照片，只能先检验检测环节。',
    next: '用同摆位的正常与遮挡图建立配对，保留漏检帧。若获得执行条件，再逐回合连接抓取与释放记录。',
    nodeIds: ['node-cognition-q01', 'node-cognition-q09', 'app-gap-check', 'vision-object-detection'],
    experimentIds: ['exp-b'],
    evidenceIds: ['ev-cognition-mask', 'ev-cognition-gg'],
  },
  {
    id: 'rev-cognition-timing',
    date: '2026-12-12',
    question: 'Q02 · 加快推理是否足以改善闭环？',
    before:
      '旧 question 提醒离线测速不能证明任务提升。1c77e9c 的 infra-speed-question 也要求分段计时，两张卡的主问题相同。',
    issue: '互评指出更新记录主要描述操作。即使写了“补充延迟节点”，也无法判断要检验哪一个推断。',
    change:
      '保留 question 作为 Q02 的判断入口，infra-speed-question 提供计时边界。comparison 加入不能直接比较的两组匀速基线，experiment 给出重算步骤。',
    reason:
      'A1-fast 同时改了速度与等待，数值差不能用来估计加速效应。把控制变量的理由放回具体数据，才能避免对名称作因果解读。',
    basis:
      '1c77e9c 的 src/lib/infra-content.ts。src/content/experiments/run-a.mjs 的 A1 与 A1-fast 配置，summary.json 中相应误差为 20 与 24 毫米。',
    judgment: '这两组适合核验位移公式。推理延迟的影响要在相同策略、相同运动输入下比较。',
    unresolved: '真实执行时排队和传输各占多久仍未知。实验 C 计划测分辨率与推理开销，尚无正式测量。',
    next: '对 C 的同一张图保留各输入档位的延迟与定位误差，先检查是否改变了两个变量，再决定能否用于时间分析。',
    nodeIds: ['question', 'comparison', 'experiment', 'latency'],
    experimentIds: ['exp-a', 'exp-c'],
    evidenceIds: ['ev-cognition-a-q06', 'ev-cognition-async'],
  },
  {
    id: 'rev-cognition-threshold',
    date: '2026-12-12',
    question: 'Q10 · 达标率相同，误差也一样吗？',
    before: '实验 A 的协议同时提供误差分布和容差内比例，仅从达标率无法知道两组还有多少余量。',
    issue: 'A3 重观测后外推在两个延迟档都达到 480/480。若只展示这一列，会漏掉分布变化。',
    change:
      '本次用 AI 辅助复算，从原始坐标求出距离，按种子与帧号配对，补报 P95、误差变大的帧数与事后 10 毫米阈值分析。Q02 和 Q10 保留原 20 毫米结果。',
    reason:
      '回应互评中“缺少观察和依据”的问题。改变阈值即可改变达标率差异，应公开原判据，避免事后挑选有利指标。',
    basis:
      'f545713 的 public/experiments/a/raw.csv，result-a-motion-v1 的 A3-70-combined 与 A3-15-combined。P95 从 10.02 降至 4.95 毫米，但有 38 对帧变差。10 毫米下分别为 455/480、480/480。',
    judgment: '本次模拟中存在达标率饱和。尾部误差缩小与逐帧均改善是两种不同主张。',
    unresolved: '四个种子下的连续帧并非 480 次独立抓放。真实夹爪的允许误差也未测定。',
    next: '先依据夹爪与杯身几何确定容差，再用未参与阈值选择的轨迹检验，保留差异消失或反向的结果。',
    nodeIds: ['node-cognition-q10', 'question', 'app-evaluation', 'node-cognition-error'],
    experimentIds: ['exp-a'],
    evidenceIds: ['ev-cognition-a-q02', 'ev-cognition-a-q10'],
  },
  {
    id: 'rev-cognition-memory',
    date: '2026-12-12',
    question: 'Q08 · 该继续外推，还是重新观测？',
    before: '恒速推导支持用历史位置和已知速度补偿等待，推导未处理速度估计噪声和转向。',
    issue: '转弯条件下，若只展示一个推理档位，外推与重观测谁占优会得到相反的答案。',
    change: '把两档延迟并列写入 Q08。增加四格消融，单列沿用历史位置、外推、重观测和组合。',
    reason: '仅比较外推和重观测时，两档数据给出的优先次序不同。判断要注明推理延迟和容差。',
    basis:
      'f545713 的 public/experiments/a/raw.csv，result-a-motion-v1 转弯组，20 毫米内帧数。70 毫秒时外推 304、重观测 260。15 毫秒时外推 423、重观测 477。每格 480 帧。',
    judgment: '在这两个配置之间，单用外推与单用重观测的达标帧数排序发生翻转。现有两点不足以确定切换阈值。',
    unresolved: '模拟有已知的目标对应。遮挡后同色杯之间会不会换目标仍未知。',
    next: '加入中间延迟档并按种子报告差值。另用双杯连续视频检查身份交换，不能把 B 的单图检测当成跟踪实验。',
    nodeIds: ['node-cognition-q08', 'node-cognition-ablation', 'vision-visual-feedback'],
    experimentIds: ['exp-a', 'exp-b'],
    evidenceIds: ['ev-cognition-a-q08', 'ev-cognition-retry'],
  },
  {
    id: 'rev-cognition-scale',
    date: '2026-12-12',
    question: 'Q03 与 Q07 · 模型和数据该怎样扩充？',
    before: '视觉卡已经给出 VLA 和示教训练入口，仍需明确参数量、输入像素和示教覆盖各自代表什么。',
    issue:
      '拿不同模型的成绩说明规模因果效应，会同时带入训练配方与视觉编码器的变化。多拍相邻帧也不会自然产生新场景。',
    change: '核对 RT-2、OpenVLA、DROID 与示教规模研究摘要，加入同族模型对照和固定预算的场景留出方案。',
    reason: '把比较依据与可能改判的条件一并保留，让下一次更新可以解释为什么继续扩充或停止扩充。',
    basis:
      'OpenVLA 摘要比较了参数量不同的系统，同时说明组件和数据差异。Data Scaling Laws 摘要分别考察示教数、对象数和环境数。',
    judgment: '语言消歧与持续控制要分开验收。实验 C 固定权重改变输入尺寸，只能回答这一模型在特定设备的取舍。',
    unresolved: '目前没有同训练预算下的规模实验，也没有可用于本任务的示教学习曲线。',
    next: '先按拍摄批次和杯型清点 B 的独立样本，再报告 C 的条件曲线。只有获得可比模型后才检验参数规模假设。',
    nodeIds: ['node-cognition-q03', 'node-cognition-q07', 'node-cognition-causality'],
    experimentIds: ['exp-b', 'exp-c'],
    evidenceIds: ['ev-cognition-rt2', 'ev-cognition-openvla', 'ev-cognition-droid', 'ev-cognition-scaling'],
  },
];

// Preserve the structured local record and project the same facts into the strict wire schema.
const review = '待作者复核' as const;
const evidence = researchRecords.map((r) => ({
  id: 'ev-' + r.id,
  type: '项目分析' as const,
  detail: r.basis,
  locator: r.date + ' · ' + r.question,
  verification: '未验证' as const,
  review,
}));
export const history = researchRecords.map((r) => ({
  id: r.id,
  date: r.date,
  nodeIds: r.nodeIds,
  review,
  reason: [r.question, r.change, r.reason].join(' '),
  evidenceIds: ['ev-' + r.id, ...r.evidenceIds],
  reflection: [
    'AI 辅助分析，待作者复核。',
    r.before,
    r.issue,
    r.judgment,
    r.unresolved,
    '关联实验 ' + r.experimentIds.join('、'),
  ].join(' '),
  next: r.next,
}));
export default { history, evidence } satisfies ContentModule;
