import { nodeId } from './resources.ts';

// 用 arXiv Submission history 的 v1 UTC 日期排序。解读以登记版本为准，不将增补内容倒推到首稿。
type Track = '视觉' | '操作' | '视觉语言动作' | '数据' | '部署与评测';
type Event = [date: string, key: string, track: Track, title: string, detail: string, reference?: string];
const events: Event[] = [
  ['2014-05-01', 'coco', '数据', 'COCO 把目标放回日常场景', '实例标注允许分别评估同一张图里相互遮挡的杯子。'],
  [
    '2017-03-27',
    'dexnet',
    '操作',
    'Dex-Net 2.0 为候选抓取评分',
    '几何建模、生成候选和选择抓取仍分阶段进行，学习进入了质量预测环节。',
  ],
  [
    '2019-09-26',
    'rlbench',
    '部署与评测',
    'RLBench 组织仿真任务',
    '多种观测和分阶段操作使人可以把视觉输入与任务完成分开检查。',
  ],
  [
    '2020-05-26',
    'detr',
    '视觉',
    'DETR 将检测写成集合预测',
    '一对一匹配简化框去重。要找的类别仍由检测训练任务给定。',
  ],
  [
    '2021-02-26',
    'clip',
    '视觉',
    'CLIP 用文本定义候选类别',
    '同一图像可以换一组描述再判断，全图匹配仍缺少实例定位。',
  ],
  [
    '2021-07-30',
    'maniskill',
    '部署与评测',
    'ManiSkill 关注物体形状迁移',
    '同类资产内部的结构差异也可以成为测试条件。',
  ],
  [
    '2021-12-06',
    'calvin',
    '部署与评测',
    'CALVIN 连续执行语言指令',
    '前一步造成的位置偏差可能改变下一步的成功机会。',
  ],
  ['2022-03-07', 'dino', '视觉', 'DINO 改进查询训练', '对候选框施加扰动并训练判别，沿着 DETR 系列改进检测器。'],
  [
    '2022-12-13',
    'rt1',
    '操作',
    'RT-1 把指令与观测映射到动作',
    '机器人示教可以直接监督下一步动作，无须把检测框指定为唯一中间接口。',
  ],
  [
    '2023-03-07',
    'diffusion',
    '操作',
    'Diffusion Policy 建模多种动作序列',
    '滚动执行要在动作连贯与及时响应之间选择执行长度。',
  ],
  [
    '2023-03-09',
    'grounding-dino',
    '视觉',
    'Grounding DINO 把短语落到框上',
    '让语言进入检测查询与解码，评测时区分开放词汇迁移和目标集微调。',
  ],
  [
    '2023-03-27',
    'siglip',
    '视觉',
    'SigLIP 改变图文配对损失',
    '逐对计算图文匹配目标，为后来的多模态模型提供一种预训练选择。',
  ],
  ['2023-04-05', 'sam', '视觉', 'SAM 从提示生成掩膜', '为有歧义的提示保留多个解释，评测须说明谁选了最后的掩膜。'],
  ['2023-04-14', 'dinov2', '视觉', 'DINOv2 学习可复用的视觉特征', '这条自监督路线与前面的同名检测器分开。'],
  ['2023-04-23', 'act', '操作', 'ACT 将双臂动作分块', '时间集成允许不同观测下的多次预测共同决定当前关节目标。'],
  [
    '2023-06-05',
    'libero',
    '部署与评测',
    'LIBERO 把迁移与遗忘纳入评测',
    '学习顺序与任务套件会影响对策略能力的判断。',
  ],
  [
    '2023-07-28',
    'rt2',
    '视觉语言动作',
    'RT-2 把动作写成词元',
    '视觉语言数据与机器人示教可共同微调，但选择物体和掌握新动作仍需分别检验。',
  ],
  [
    '2023-08-24',
    'bridge',
    '数据',
    'BridgeData V2 扩大操作场景覆盖',
    '多种布景和任务为检查同类平台的迁移提供训练轨迹。',
  ],
  [
    '2023-10-13',
    'oxe',
    '数据',
    'Open X-Embodiment 与 RT-X',
    '多平台轨迹有了共同读取入口，模型仍须解释不同平台的观测和动作。',
  ],
  [
    '2023-12-13',
    'foundationpose',
    '视觉',
    'FoundationPose 处理物体位姿',
    '给出参考图或模型后，可进一步追踪物体相对相机的位置和朝向。',
  ],
  [
    '2024-03-19',
    'app-droid',
    '数据',
    'DROID 扩展真实示教地点',
    '分布式采集让场景变化进入训练与测试设计。',
    'droid',
  ],
  [
    '2024-06-13',
    'openvla',
    '视觉语言动作',
    'OpenVLA 开放模型与适配流程',
    '将双分支视觉特征与离散动作结合，支持检查训练混合物与部署条件。',
  ],
  [
    '2024-09-05',
    'openvla',
    '部署与评测',
    'OpenVLA v3 中的量化对照',
    '按 v3 表 5 和表 11 复查控制模式。此处日期为版本提交日，未断言该对照首次出现于 v3。',
  ],
  [
    '2024-10-31',
    'app-embodiedrag',
    '操作',
    'EmbodiedRAG 检索场景子图',
    '规划器可以先取回与指令相关的环境信息，减少无关实体。',
    'embodiedrag',
  ],
  [
    '2024-10-31',
    'pi0',
    '视觉语言动作',
    'π₀ 生成连续动作块',
    '把预训练视觉语言表征与流匹配结合，分开评价直接使用和专项训练。',
  ],
];

export const timeline = events.map(([date, key, track, title, detail, ref]) => ({
  id: 'time-' + key + '-' + date,
  date,
  track,
  title,
  detail,
  nodeId: nodeId(key),
  referenceIds: ['ref-' + (ref ?? key)],
  review: '待作者复核' as const,
  dateLocator: 'arXiv · Submission history · ' + (date === '2024-09-05' ? 'v3' : 'v1'),
}));

type Lineage = [
  from: string,
  to: string,
  type: '时间先后' | '方法继承' | '研究影响' | '直接基于' | '数据使用',
  basis: string,
];
const lineage: Lineage[] = [
  ['dexnet', 'rt1', '时间先后', '两个阶段的例子，分别学习候选评分和指令条件策略，不主张权重或代码沿用。'],
  ['detr', 'dino', '方法继承', 'DINO 摘要明确讨论改进 DETR 系列的查询与去噪。'],
  ['dino', 'grounding-dino', '直接基于', 'Grounding DINO 第 2 页说明所用检测器与新增语言融合。'],
  ['clip', 'grounding-dino', '时间先后', '从图文分类到短语定位的任务对照，不主张使用 CLIP 权重。'],
  ['rt1', 'rt2', '研究影响', 'RT-2 第 2 页说明评测协议来源，模型骨干另有来源。'],
  ['rt2', 'openvla', '方法继承', 'OpenVLA §3.2 引用 RT-2 的动作离散化做法。'],
  ['siglip', 'openvla', '直接基于', 'OpenVLA §3.1 通过 Prismatic 使用预训练的 SigLIP。'],
  ['dinov2', 'openvla', '直接基于', 'OpenVLA §3.1 描述与 SigLIP 的特征拼接。'],
  ['bridge', 'openvla', '数据使用', 'OpenVLA 附录 A 表 3 给出训练混合物。'],
  ['oxe', 'openvla', '数据使用', 'OpenVLA §3.3 说明 OXE 的筛选。'],
  ['app-droid', 'openvla', '数据使用', 'OpenVLA §3.3 限定了使用 DROID 的训练阶段。'],
  ['openvla', 'pi0', '时间先后', 'π₀ 图 7 把 OpenVLA 当作比较对象，§IV 说明初始化采用 PaliGemma。'],
  ['app-droid', 'pi0', '数据使用', 'π₀ 第 6 页列出开放数据来源。'],
];
function firstEvent(key: string) {
  const item = timeline.find((t) => t.nodeId === nodeId(key));
  if (!item) throw Error('缺少时间轴事件 ' + key);
  return item;
}
export const timelineLinks = lineage.map(([from, to, type, basis]) => {
  const start = firstEvent(from),
    end = firstEvent(to);
  return {
    source: start.id,
    target: end.id,
    type,
    basis,
    referenceIds: [...start.referenceIds, ...end.referenceIds],
    review: '待作者复核' as const,
  };
});
