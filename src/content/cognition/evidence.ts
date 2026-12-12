export const review = '待作者复核' as const;

// References already registered by the ecosystem module keep their original IDs.
const shared = new Set(['detr', 'rt2', 'openvla', 'droid', 'libero']);
export const refId = (key: string) => (shared.has(key) ? 'ref-' + key : 'ref-cognition-' + key);
export const paperEvidence = (key: string) => 'ev-cognition-' + key;

const additions: [string, string, string][] = [
  ['mask', 'Mask R-CNN', '1703.06870'],
  [
    'gg',
    'Closing the Loop for Robotic Grasping: A Real-time, Generative Grasp Synthesis Approach',
    '1804.05172',
  ],
  ['qt', 'QT-Opt: Scalable Deep Reinforcement Learning for Vision-Based Robotic Manipulation', '1806.10293'],
  [
    'dex',
    'Dex-NeRF: Using a Neural Radiance Field to Grasp Transparent Objects',
    'https://proceedings.mlr.press/v164/ichnowski22a.html',
  ],
  ['ok', 'OK-Robot: What Really Matters in Integrating Open-Knowledge Models for Robotics', '2401.12202'],
  ['simpler', 'Evaluating Real-World Robot Manipulation Policies in Simulation', '2405.05941'],
  ['scaling', 'Data Scaling Laws in Imitation Learning for Robotic Manipulation', '2410.18647'],
  [
    'retry',
    'Robustness via Retrying: Closed-Loop Robotic Manipulation with Self-Supervised Learning',
    'https://proceedings.mlr.press/v87/ebert18a.html',
  ],
  [
    'aha',
    'AHA: A Vision-Language-Model for Detecting and Reasoning Over Failures in Robotic Manipulation',
    '2410.00371',
  ],
  [
    'async',
    'Asynchronous Robot Inference: Decoupling Action Prediction and Execution',
    'https://huggingface.co/blog/async-robot-inference',
  ],
];
export const references = additions.map(([key, title, source]) => ({
  id: refId(key),
  title,
  url: source.startsWith('https:') ? source : 'https://arxiv.org/abs/' + source,
  type: key === 'async' ? ('official' as const) : ('paper' as const),
  reading: key === 'async' ? ('来源已核对' as const) : ('摘要已阅读' as const),
}));

const findings: Record<string, string> = {
  detr: 'DETR 以集合预测做检测，用全局损失匹配预测和标注。未考查杯子接触。',
  mask: 'Mask R-CNN 在框识别之外并行估计每个实例的掩膜，论文评测区分框与实例分割。',
  gg: 'GG-CNN 从深度图逐像素估计抓取质量与姿态。论文包含动态物体抓取测试，未给出本项目放置结果。',
  rt2: 'RT-2 将动作表示为文本词元并联合微调，报告了对未见指令和新物体的泛化。',
  openvla:
    '作者报告 OpenVLA 在所测任务中超过参数更多的 RT-2-X，同时提到数据多样性与组件差异。该比较没有单独控制规模。',
  qt: 'QT-Opt 用视觉强化学习学习长期抓取价值，作者演示了仅用 RGB 视觉的闭环纠偏和重新抓取。',
  dex: '透明物体给现有深度相机带来定位与几何估计困难。论文测试多相机和光照布置，不能照搬到单相机桌面。',
  ok: 'OK-Robot 将视觉语言检测、导航和抓取原语集成，在家庭取放中报告整体结果及整洁环境下的结果。',
  simpler: 'SIMPLER 缓解控制与视觉差异后，在成对评测中观察到仿真与实机表现相关。没有保证新场景数值一致。',
  droid: 'DROID 汇集跨场景和任务的示教，作者报告借助该数据训练的策略泛化改善。',
  scaling: '作者分别研究环境数、对象数与示教量，在其任务上观察到每种条件的重复示教收益趋缓。',
  retry: '研究以图像配准跟踪目标，结合视频预测控制器持续重试，目标对应是方案的重要前提。',
  aha: 'AHA 用模拟中的成功示范扰动构造失败轨迹，评估失败解释并测试下游反馈。',
  libero: 'LIBERO 通过多组任务研究操作策略的知识迁移，任务顺序和预训练也是考察因素。',
  async:
    'LeRobot 案例将策略推理和执行拆为可跨机器的进程，用动作队列支持重规划。未隔离网络与模型各自的因果效应。',
};
export const literature = Object.entries(findings).map(([key, detail]) => ({
  id: paperEvidence(key),
  type: '文献' as const,
  detail,
  referenceIds: [refId(key)],
  locator: key === 'async' ? '官方文章 · TL;DR 与双进程架构说明' : '原论文摘要 · ' + key,
  verification: '未验证' as const,
  review,
}));

// Frozen to a particular Lab A result. The test recomputes these from the raw paired frames.
export const observations: Record<string, string> = {
  Q02: '重观测后外推时，模拟推理延迟由 70 降到 15 毫秒，P95 从 10.02 降至 4.95 毫米。按种子与帧号配对，仍有 38 对的误差反而增大。整体尾差下降不能保证逐帧改善。',
  Q06: '匀速基线的模拟值与理论位移相差不足十亿分之一毫米，只验证了这段计算。模型没有机械臂、接触与释放，无法据此估计实机成功率。',
  Q08: '转弯组在 70 毫秒时仅外推有 304 帧达标，仅重观测有 260 帧。降至 15 毫秒后分别为 423 与 477 帧，排序翻转。两种信息如何取舍取决于等待时间，单目标模拟仍无法检验身份交换。',
  Q10: '两档延迟下，重观测后外推都达到 480/480 帧落入 20 毫米。事后将同一批误差按 10 毫米重算，70 毫秒组为 455/480，15 毫秒组为 480/480。阈值会掩盖差异，事后分析不能冒充预定验收。',
};
export const simulation = Object.entries(observations).map(([code, text]) => ({
  id: 'ev-cognition-a-' + code.toLowerCase(),
  type: '模拟实验' as const,
  resultId: 'result-a-motion-v1',
  verification: '模拟已验证' as const,
  review,
  detail: (code === 'Q06' ? 'A1 与 A1-fast。' : 'A3 转弯组，每配置 4 个种子各 120 帧，容差 20 毫米。') + text,
  locator:
    'public/experiments/a/raw.csv · ' +
    (code === 'Q06' ? 'A1 两组' : code === 'Q08' ? 'A3 velocity 与 refresh' : 'A3 combined') +
    ' · 2026-12-12',
}));

// Only needed in an isolated checkout before the shared bibliography is registered.
export const sharedSources = [
  ['detr', 'End-to-End Object Detection with Transformers', '2005.12872'],
  ['libero', 'LIBERO: Benchmarking Knowledge Transfer for Lifelong Robot Learning', '2306.03310'],
  ['rt2', 'RT-2: Vision-Language-Action Models Transfer Web Knowledge to Robotic Control', '2307.15818'],
  ['droid', 'DROID: A Large-Scale In-The-Wild Robot Manipulation Dataset', '2403.12945'],
  ['openvla', 'OpenVLA: An Open-Source Vision-Language-Action Model', '2406.09246'],
].map(([key, title, source]) => ({
  id: refId(key),
  title,
  url: 'https://arxiv.org/abs/' + source,
  type: 'paper' as const,
  reading: '摘要已阅读' as const,
}));
