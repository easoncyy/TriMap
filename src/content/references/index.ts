import type { ContentModule } from '../contract.ts';
import { papers, type PaperKey } from './papers.ts';

type SourceType = 'paper' | 'technical-report' | 'repository' | 'documentation' | 'dataset' | 'model' | 'project';
export type ResearchReference = {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  venue: string;
  url: string;
  doi: string | null;
  arxivId: string | null;
  version: string;
  sourceType: SourceType;
  reviewLevel: '摘要核读' | '正文选读' | '页面核对';
  checkedAt: string;
  locator: string;
  supportedClaims: string[];
  scope: string;
  limitations: string;
  publicationUrl?: string;
};

const checkedAt = '2026-12-12';
// 页码从 PDF 首页计。书目年份为预印本首发年，会议版另列，不混用两版表号。
type Reading = [
  claim: string,
  limit: string,
  locator?: string,
  venue?: string,
  publicationUrl?: string,
  doi?: string,
];
const readings: Record<PaperKey, Reading> = {
  embodiedrag: [
    '按任务检索场景子图，重规划时可补回先前被排除的实体和属性。',
    '规划上下文的选择不能代替动作控制。',
    '摘要与 p.7 重规划反馈分析',
  ],
  coco: ['COCO 在日常场景中按物体实例标注轮廓。', '不含机械臂动作或接触结果。'],
  dexnet: ['用合成几何与解析抓取质量为深度图上的候选抓取训练评分器。', '候选抓取的质量无法代表运输与放置。'],
  rlbench: ['RLBench 提供手工设计的仿真任务与多种传感观测。', '更换观测或动作模式会改变难度。'],
  detr: [
    '一对一匹配训练集合检测器，COCO 上小目标和大目标的表现不同。',
    '框的 AP 不能回答接触点是否可用。',
    '§3.1–3.2，p.9 表 1，p.17 结论',
    'ECCV 2020',
    'https://www.ecva.net/papers/eccv_2020/papers_ECCV/html/832_ECCV_2020_paper.php',
  ],
  clip: [
    '图文对比预训练允许用文字定义分类器，提示措辞会改变结果。',
    '零样本指下游协议，无法据此保证预训练从未见过相似图片。',
    '§2.3 图 3，§3.1 图 4–5，§3.3',
    'ICML 2021 · PMLR 139',
    'https://proceedings.mlr.press/v139/radford21a.html',
  ],
  maniskill: ['首版 ManiSkill 在 SAPIEN 中用同类不同形状的资产检验操作泛化。', '与后续版本的任务和分数分开记录。'],
  calvin: ['CALVIN 研究按自然语言组合长时序操作。', '长链失败不能直接归因于某个单独技能。'],
  dino: ['检测器 DINO 改进 DETR 系列的去噪训练和查询初始化。', '与自监督视觉特征 DINOv2 分属不同工作。'],
  rt1: [
    'RT-1 将带语言条件的图像序列压缩为词元并预测离散动作。',
    '机器人、指令集与场景限定了迁移范围。',
    '摘要，方法图与图像、动作编码段落',
  ],
  diffusion: [
    '条件去噪可生成动作序列，滚动执行长度和模型选择会影响测得的表现。',
    '不同策略的控制空间有差别，不能把增益完全归给网络。',
    '§2–4，图 5，§5.2–5.3 表 1–3，§9',
    'arXiv 扩展稿 v5（另有 RSS 2023 版）',
    'https://roboticsproceedings.org/rss19/p026.html',
  ],
  'grounding-dino': [
    '在检测器 DINO 中融合语言，论文分别报告零样本迁移与微调结果。',
    '含 COCO 训练数据的行不属于严格零样本。',
    '§2–3 图 3，p.8 表 2 及其脚注',
    'ECCV 2024',
    'https://www.ecva.net/papers/eccv_2024/papers_ECCV/papers/06319.pdf',
  ],
  siglip: ['SigLIP 对图文配对计算 sigmoid 损失，无需全批次 softmax 归一化。', '预训练目标没有定义机器人动作。'],
  sam: [
    'SAM 对含歧义的提示返回候选掩膜，默认选择和参考真值选优是两种评测。',
    '单点协议利用标注生成提示。',
    '图 1，图 9a 及 p.9 正文，附录 pp.17、19',
    'ICCV 2023',
    'https://openaccess.thecvf.com/content/ICCV2023/papers/Kirillov_Segment_Anything_ICCV_2023_paper.pdf',
  ],
  dinov2: ['自监督特征可迁移至多类视觉下游任务。', '通用表征不直接输出机器人坐标。'],
  act: [
    'ACT 对未来关节目标分块建模，阶段得分揭示了抓住后仍会失败的情况。',
    '小样本真机任务与脚本仿真分开看。',
    '图 1、5、7，p.8 表 I，图 8，附录 F',
    'RSS 2023',
    'https://roboticsproceedings.org/rss19/p016.html',
    '10.15607/RSS.2023.XIX.016',
  ],
  libero: [
    'LIBERO 通过一系列仿真任务研究知识迁移和遗忘。',
    '联合微调后的成功率不能替代顺序学习评测。',
    '摘要，p.4 图 2 及任务生成部分',
  ],
  rt2: [
    'RT-2 借用 RT-1 评测协议，将动作编码为文本词元参与视觉语言联合微调。',
    '语义迁移不保证学会未示教的运动。',
    '摘要，p.2 研究设计，p.7 评测协议',
  ],
  bridge: [
    'BridgeData V2 提供跨环境的操作轨迹，覆盖不同任务与物体。',
    '同平台跨场景的表现不等于跨机械臂迁移。',
    'p.4 图 2，pp.5–7 §4.1–4.2',
  ],
  oxe: [
    'Open X-Embodiment 汇集多种机器人数据，RT-1-X 与 RT-2-X 采用不同训练配方。',
    '统一存储格式仍须解释各平台动作。',
    '首页合作署名，pp.4–6 模型与训练混合物',
  ],
  foundationpose: [
    'FoundationPose 用 CAD 或参考图像支持新物体位姿估计与跟踪。',
    '未知物体仍需参考信息。',
    'pp.7–8 图 6、pp.14–15 Creating Reference Images',
  ],
  droid: [
    'DROID 通过分布式采集扩展真实场景覆盖，另用重投影误差检查相机到基座的标定。',
    '使用相机外参须确认发布批次。',
    '摘要，附录 pp.19–22 图 13–14 与重投影误差',
  ],
  openvla: [
    'OpenVLA 拼接两种视觉特征，量化结果受控制方式影响，另有 LIBERO 微调评测。',
    '不同控制协议、数据过滤和精度条件须分开解释。',
    '§3.1–3.3，§5.3 表 2，附录表 3、5、11 及 E.1–2 表 12',
    'CoRL 2024 · PMLR 270 (2025)',
    'https://proceedings.mlr.press/v270/kim25c.html',
  ],
  pi0: [
    'π₀ 以 PaliGemma 初始化，利用流匹配生成连续动作块，分阶段评估预训练与后训练。',
    '平均任务进度不能直接解释为整段成功率。',
    '§IV–VII，图 5–7，pp.11–12 讨论，p.17 评分说明',
    'RSS 2025',
    'https://roboticsproceedings.org/rss21/p010.html',
    '10.15607/RSS.2025.XXI.010',
  ],
};

function paper(key: PaperKey): ResearchReference {
  const meta = papers[key];
  const [claim, limitations, locator, venue, publicationUrl, doi] = readings[key];
  return {
    ...meta,
    id: 'ref-' + key,
    sourceType: 'paper',
    checkedAt,
    venue: venue ?? 'arXiv 预印本',
    doi: doi ?? null,
    ...(publicationUrl ? { publicationUrl } : {}),
    url: 'https://arxiv.org/abs/' + meta.arxivId + meta.version,
    reviewLevel: locator ? '正文选读' : '摘要核读',
    scope: locator ? '摘要与所列正文或附录选段，未通读全文' : '仅题录与摘要',
    locator: locator ?? 'Abstract',
    supportedClaims: [claim],
    limitations,
  };
}

function page(
  key: string,
  sourceType: SourceType,
  title: string,
  author: string,
  url: string,
  locator: string,
  claim: string,
  limitations: string,
  version = '滚动页面，未锁定提交',
): ResearchReference {
  return {
    id: 'ref-' + key,
    sourceType,
    title,
    authors: [author],
    year: null,
    venue: new URL(url).hostname,
    url,
    version,
    checkedAt,
    locator,
    doi: null,
    arxivId: null,
    supportedClaims: [claim],
    scope: '核对页面所列部分，未运行或复现实验',
    reviewLevel: '页面核对',
    limitations,
  };
}

function repo(
  key: string,
  slug: string,
  section: string,
  claim: string,
  limit = '仅确认实现入口，未验证本机依赖或权重。',
) {
  return page(
    key + '-code',
    'repository',
    slug,
    slug.split('/')[0],
    'https://github.com/' + slug,
    'README · ' + section,
    claim,
    limit,
  );
}
const resources = [
  page(
    'ros-realtime',
    'documentation',
    'Understanding real-time programming — tutorial',
    'ROS 2',
    'https://docs.ros.org/en/rolling/Capabilities/Motion-planning/Real-Time-Programming.html',
    'Background 与 pendulum 演示',
    '实时性要考察截止时间和延迟变化，教程提供摆控制演示。',
    '演示数据无法代表机械臂的端到端延迟。',
    'Rolling',
  ),
  repo('detr', 'facebookresearch/detr', 'Model Zoo、Evaluation', '提供 COCO 检测权重和评测流程。'),
  repo('clip', 'openai/CLIP', 'Usage、Zero-Shot Prediction', '可分别编码图片和候选文字，再比较匹配分数。'),
  repo('dino', 'IDEA-Research/DINO', 'Model Zoo', '列出检测骨干与相应训练计划。'),
  repo(
    'grounding-dino',
    'IDEA-Research/GroundingDINO',
    'Explanations/Tips for Grounding DINO Inputs and Outputs',
    '文本短语与候选框的筛选涉及文字和框两个阈值。',
  ),
  repo(
    'sam',
    'facebookresearch/segment-anything',
    'Getting Started、Model Checkpoints',
    '提供图像预测器和不同骨干的权重。',
  ),
  repo('dinov2', 'facebookresearch/dinov2', 'Pretrained backbones', '可通过 PyTorch Hub 取用视觉骨干。'),
  repo(
    'foundationpose',
    'NVlabs/FoundationPose',
    'Run model-based demo',
    '提供带模型的位姿跟踪示例 run_demo.py。',
  ),
  repo(
    'dexnet',
    'BerkeleyAutomation/dex-net',
    'Overview、Datasets',
    '可读取物体、抓取和质量指标。',
    '旧版依赖，数据接口与策略推理应区分。',
  ),
  repo(
    'rt1',
    'google-research/robotics_transformer',
    'Features、Using trained checkpoints',
    '提供动作编码测试和不同训练配置的检查点。',
  ),
  repo('aloha', 'tonyzhaozh/aloha', 'Repo Structure、Quick start guide', '提供主从臂遥操作与数据采集环境说明。'),
  repo('act', 'tonyzhaozh/act', 'Repo Structure、Example Usages', '提供 MuJoCo 仿真、脚本示教、训练与评测示例。'),
  repo(
    'diffusion',
    'real-stanford/diffusion_policy',
    'Try it out、Reproducing Simulation Benchmark Results',
    '提供仿真基准复现配置与训练日志。',
  ),
  repo(
    'openvla',
    'openvla/openvla',
    'Getting Started、LIBERO Simulation Benchmark Evaluations',
    '提供动作预测和 LIBERO 评测入口。',
  ),
  repo(
    'pi0',
    'Physical-Intelligence/openpi',
    'Model Checkpoints',
    '列出供微调的 pi0_base 及其他检查点。',
    '仓库含多代策略，不能把 FAST 或 π₀.₅ 的结果归给 π₀。',
  ),
  repo(
    'bridge',
    'rail-berkeley/bridge_data_v2',
    'Data、Training、Evaluation',
    '提供数据获取、行为克隆和评测流程。',
  ),
  repo(
    'oxe',
    'google-deepmind/open_x_embodiment',
    'Dataset Access',
    '各数据集按 RLDS episode 表示，并提供查看轨迹的笔记本。',
  ),
  repo(
    'libero',
    'Lifelong-Robot-Learning/LIBERO',
    'Datasets、Getting Started',
    '可以按套件下载示教并检索具体任务。',
  ),
  repo('rlbench', 'stepjam/RLBench', 'Install、示例', '说明 CoppeliaSim 依赖与任务观测配置。'),
  repo('calvin', 'mees/calvin', 'Evaluation: The Calvin Challenge', '提供按指令序列评价的入口。'),
  repo(
    'maniskill',
    'mani-skill/ManiSkill',
    'ManiSkill 3 · Getting Started',
    '现行实现入口覆盖仿真环境的创建。',
    '此入口为第三代，不能直接复现首版论文。',
  ),
  repo('lerobot', 'huggingface/lerobot', 'LeRobotDataset、策略训练示例', '可检查状态与动作字段并选择 ACT 训练。'),
  page(
    'libero-guide',
    'documentation',
    'LIBERO · LeRobot',
    'Hugging Face',
    'https://huggingface.co/docs/lerobot/en/libero',
    '套件表、env.task 示例',
    '可显式选择空间、物体、目标或长序列套件。',
    '软件版本和评测参数需记录。',
  ),
  page(
    'openvla-model',
    'model',
    'openvla/openvla-7b',
    'OpenVLA',
    'https://huggingface.co/openvla/openvla-7b',
    'Model Card · 使用示例',
    '权重页给出加载与动作解码入口。',
    '动作反归一化参数取决于机器人和训练数据。',
  ),
  page(
    'coco-data',
    'dataset',
    'Common Objects in Context',
    'COCO Consortium',
    'https://cocodataset.org/',
    'Download',
    '提供图像和标注下载入口。',
    '实验须另记划分与标注版本。',
  ),
  page(
    'droid-data',
    'dataset',
    'DROID',
    'DROID Dataset Team',
    'https://droid-dataset.github.io/',
    'Updates · April 2025',
    '项目公告为部分轨迹更新了相机标定。',
    '原始版本与修订标定不能混用。',
  ),
  page(
    'rt2-project',
    'project',
    'RT-2',
    'Google DeepMind',
    'https://robotics-transformer2.github.io/',
    '模型图与任务案例',
    '展示从语言指令到动作词元的机器人案例。',
    '视频选择不能代表总体成功率，未确认开放权重。',
  ),
  page(
    'open3d',
    'documentation',
    'Point cloud',
    'Open3D',
    'https://www.open3d.org/docs/release/tutorial/geometry/pointcloud.html',
    'Voxel downsampling、Vertex normal estimation',
    '体素下采样与邻域法线估计可分步检查。',
    '稀疏观测无法补回遮挡面。',
    '0.19.0',
  ),
  page(
    'mujoco',
    'documentation',
    'Computation',
    'MuJoCo',
    'https://mujoco.readthedocs.io/en/stable/computation/index.html',
    'Computation · 接触和约束',
    '仿真接触响应依赖约束与动力学求解。',
    '参数需要独立标定，stable 链接会更新。',
  ),
  page(
    'isaac',
    'documentation',
    'What Is Isaac Sim?',
    'NVIDIA',
    'https://docs.isaacsim.omniverse.nvidia.com/latest/index.html',
    '概览与合成数据入口',
    '支持机器人仿真与合成数据工作流。',
    '真实图像噪声与材料特性仍需校验。',
  ),
];

export const referenceRegistry: ResearchReference[] = [
  ...(Object.keys(papers) as PaperKey[]).map(paper),
  ...resources,
];
const byId = new Map(referenceRegistry.map((r) => [r.id, r]));

export function getReference(id: string) {
  const ref = byId.get(id);
  if (!ref) throw Error('引用不存在 ' + id);
  return ref;
}

// Supervisor 使用严格字段校验。详细阅读范围、版本与定位通过同一 ID 查询。
const catalogType = {
  paper: 'paper',
  'technical-report': 'other',
  repository: 'code',
  documentation: 'official',
  dataset: 'dataset',
  model: 'official',
  project: 'official',
} as const;
export const references = referenceRegistry.map((r) => ({
  id: r.id,
  title: r.title,
  authors: r.authors,
  url: r.url,
  type: catalogType[r.sourceType],
  ...(r.year === null ? {} : { year: r.year }),
  ...(r.doi ? { doi: r.doi } : {}),
  reading: r.sourceType === 'paper' ? ('摘要已阅读' as const) : ('来源已核对' as const),
}));

export default { references } satisfies ContentModule;
// 仅对已核过的同一来源合并。不同版本须重新核查定位，不能根据标题自动去重。
export function reuseReferences(part: ContentModule, aliases: Record<string, string>): ContentModule {
  const copy = structuredClone(part);
  const remap = new Map<string, string>();
  copy.references = (copy.references ?? []).filter((ref) => {
    if (!Object.hasOwn(aliases, ref.id)) return true;
    const canonical = getReference(aliases[ref.id]);
    const sameVersion = canonical.url === ref.url;
    const unversioned = canonical.arxivId && ref.url === 'https://arxiv.org/abs/' + canonical.arxivId;
    if ((!sameVersion && !unversioned) || (ref.doi && ref.doi !== canonical.doi)) {
      throw Error('来源或版本冲突，需重新核查 ' + ref.id);
    }
    remap.set(ref.id, canonical.id);
    return false;
  });
  function replace(record: { referenceIds?: string[] }) {
    if (record.referenceIds)
      record.referenceIds = [...new Set(record.referenceIds.map((id) => remap.get(id) ?? id))];
  }
  for (const ev of copy.evidence ?? []) replace(ev);
  const extensions = [
    ...(copy.extensions ?? []).map((e) => e.extension),
    ...(copy.nodes ?? []).map((n) => n.extension),
  ];
  for (const ext of extensions) {
    if (!ext) continue;
    replace(ext);
    for (const section of ext.sections ?? []) replace(section);
  }
  return copy;
}
