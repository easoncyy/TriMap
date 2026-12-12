type ReadingNote = {
  key: string;
  method: string;
  background: string;
  problem: string;
  principle: string;
  innovation: string;
  conditions: string;
  result: string;
  locator: string;
  limitations: string;
  tabletop: string;
  connections: string;
  related: string[];
  question: string;
};

const notes: ReadingNote[] = [
  {
    key: 'detr',
    method: 'DETR',
    background: '传统检测器会为同一物体生成多个候选框，往往要靠锚框设计和非极大值抑制来筛选。',
    problem: '能不能让网络一次交出一组互不重复的答案，即使图片里物体数量不固定？',
    principle:
      '图像特征送入 Transformer，多个可学习的查询并行预测类别和框。训练时按分类与定位代价做匈牙利匹配，每个真实物体只分给一个预测，其余查询学习“无物体”。',
    innovation: '把去重压力放进集合损失。查询之间可以共享场景信息，不需要按从左到右的固定顺序标注物体。',
    conditions: 'COCO 验证集，ResNet-50 骨干，表中 DETR 基础行，取目标框 AP 和按物体面积分组的 AP。',
    result: '总 AP 为 42.0，小目标 AP 为 20.5，大目标 AP 为 61.1。总体分数掩盖了尺度差异。',
    locator: 'p.9 表 1，DETR 行，AP、AP_S、AP_L 列',
    limitations: '表里的大小分组依据标注面积。不能把杯柄当成被单独标注的小目标，也不能从 AP 推出抓取概率。',
    tabletop: '先看两个杯子是否都得到独立框。即使目标框正确，也要检查框内是否混入相邻杯子或桌面的深度点。',
    connections: '后来的检测器 DINO 改进查询初始化与去噪训练。Grounding DINO 再引入文本条件。',
    related: ['dino', 'grounding-dino', 'coco'],
    question: '固定相机与杯型，只缩小目标在图像中的投影，漏检和框中心偏差会怎样变化？',
  },
  {
    key: 'clip',
    method: 'CLIP',
    background: '固定类别表往往只写“杯子”。人给的指令还可能包含颜色、材质或用途。',
    problem: '能否用自然语言临时定义类别，省去为每个新类别单独训练分类头的步骤？',
    principle:
      '图像与文字分别编码，在同一批次里让配对图文比其他组合更相似。推理时把候选描述编码成分类器，比较归一化特征的相似度。',
    innovation: '同一模型可以通过改写描述切换分类任务。提示模板也成为实验变量。',
    conditions:
      '跨数据集的零样本分类评估，对照为用各任务有标签样本训练的 ResNet-50 特征线性分类器。另看提示模板消融。',
    result:
      '图 5 所列 27 个数据集中，零样本 CLIP 在 16 个上高于该线性基线，但在 KITTI 距离判断上落后。图 4 显示提示设计会改变平均表现。',
    locator: 'pp.7–8 §3.1 图 4、图 5 及图注，计数只取图 5',
    limitations: '分类得分依赖候选描述集合。全图与“红杯”相似，仍无法判断两个红杯中哪一个靠近托盘。',
    tabletop: '分别对整图和裁出的单杯区域做相同文字匹配，检查模型是否借助背景猜答案。',
    connections: 'SigLIP 改用逐对损失。OpenVLA 使用的是 SigLIP 与 DINOv2 的联合视觉特征。',
    related: ['siglip', 'openvla'],
    question: '杯子不动，只互换杯垫颜色，文字匹配的首选会跟着变吗？',
  },
  {
    key: 'grounding-dino',
    method: 'Grounding DINO',
    background: '指令“拿托盘左边的杯子”同时要求理解描述和定位实例。全图分类缺少明确的输出位置。',
    problem: '怎样把任意短语交给检测器，让文字在框生成前就能影响候选位置？',
    principle: '特征增强器让视觉与词特征交换信息，按语言相关性挑选查询，跨模态解码器再更新框与词的对应关系。',
    innovation: '在特征、查询和解码多个阶段融合语言。训练时用词元对齐把区域标注与短语定位数据放到同一任务里。',
    conditions: 'COCO 2017 验证集，Grounding DINO L、Swin-L，预训练列为 O365、OI、GoldG，读 Zero-Shot 列。',
    result:
      '该行零样本检测 AP 为 52.5。紧邻的 60.7 带双剑号，作者说明该行训练已用 COCO，不能作为同条件的零样本成绩。',
    locator: 'p.8 表 2，末两行与 ‡ 脚注',
    limitations: '类别检测 AP 不检验“左边”这类关系词是否真正决定了框选。相同物体的指代需要单独评测。',
    tabletop: '把候选框传给分割器前，先保存每个短语对应的框。选错杯子时，可以追查是文字定位还是后续轮廓出了问题。',
    connections: '直接基于检测器 DINO。框可作为 SAM 的提示，这是项目建议的串联方式。',
    related: ['dino', 'sam', 'coco'],
    question: '保持图像和阈值不变，只把“左侧”换成“右侧”，返回框会正确交换吗？',
  },
  {
    key: 'sam',
    method: 'SAM',
    background: '同一个点击点可能位于杯柄、整只杯子或印花上。标注者和模型对目标范围的理解可能不同。',
    problem: '如何让一个模型处理不同提示，并在提示不足时保留多种合理轮廓？',
    principle:
      '图像编码器提取可复用的特征，提示编码器表示点和框，轻量解码器输出掩膜及其预测质量。训练时允许不同输出负责不同解释。',
    innovation: '把可提示分割任务、模型和迭代收集掩膜的数据流程一起设计，支持在新数据上直接交互。',
    conditions:
      'SA-1B 训练后跨数据集零样本评测，按标注内部距离变换取单点，用模型排首位的掩膜计算平均交并比，与 RITM 比较。',
    result: '23 个数据集中有 16 个的平均交并比更高。另列的 oracle 借助真值从 3 个候选中选优，部署时没有这项信息。',
    locator: 'p.9 图 9a 与结果段，p.19 Single point ambiguity and oracle evaluation',
    limitations: '标注生成的点和自动检测框是不同提示。单点结果不能当成整套自动定位流程的分割成绩。',
    tabletop: '分别检查杯体、杯柄和杯口区域。若杯口内的背景被当作杯身，取出的三维点可能落到桌面。',
    connections: 'Grounding DINO 提供候选框。SAM 给出像素范围，后续还需深度和独立的位姿信息。',
    related: ['grounding-dino', 'foundationpose'],
    question: '固定目标框，增加杯口背景负点，会减少误选的桌面点，还是同时删掉杯沿？',
  },
  {
    key: 'act',
    method: 'ACT',
    background: '逐帧模仿容易累积微小偏差。双手交接时，第二只手面对的实际物体位置可能已经偏离示教。',
    problem: '怎样兼顾一段动作的连贯性和依据新观测及时修正的能力？',
    principle:
      '用条件变分自编码器表示示教风格，从多视角图像和当前关节状态预测一段关节目标。滚动预测会覆盖相同时刻，时间集成将这些预测加权融合。',
    innovation: '把动作分块与重叠预测结合，减少逐步决策中的误差累积，同时避免在整块执行完之前完全忽略新观测。',
    conditions:
      'MuJoCo 双臂插接仿真，取人类示教列。3 个随机种子，每个种子评测 50 次。另查附录中真实拆糖纸的初步失败案例。',
    result: '人类示教训练的 ACT 在抓住、接触、插入三个阶段分别达到 76%、66%、20%。阶段百分比都以整批尝试为分母。',
    locator: 'p.8 图 7、表 I，Bimanual Insertion 的 ACT 行竖线右侧，另见 p.16 附录 F',
    limitations: '脚本数据对应竖线左侧。真实任务的样本和评分另列，尤其不能把抓住物体当作完成拆包。',
    tabletop: '把一次尝试分成夹住、抬起、抵达、松手后稳定。另存首次失败阶段，才能看清托盘边缘碰撞发生在哪一步。',
    connections: 'ALOHA 是示教平台，ACT 是策略。Diffusion Policy 也预测序列，但通过条件去噪生成。',
    related: ['diffusion'],
    question: '夹持后轻微移动模拟托盘，改变时间集成的权重会如何影响修正滞后？',
  },
  {
    key: 'diffusion',
    method: 'Diffusion Policy',
    background: '示教者可以从杯子左边或右边绕开障碍。直接回归平均路径可能正好撞上障碍。',
    problem: '如何在同一观测下表示多条可行的连续轨迹，又能在执行中重新看环境？',
    principle:
      '训练时给示教动作序列加入不同强度的噪声，让网络结合视觉条件预测噪声。推理从随机序列逐步去噪，执行前一段后重新观测并规划。',
    innovation: '把扩散建模放到连续动作空间，并将预测长度与实际执行长度分开，允许分别调节轨迹一致性和反应速度。',
    conditions:
      'robomimic 仿真 Square 任务，熟练者示教 ph，视觉输入，DiffusionPolicy-C、位置控制。3 个训练种子，各 50 个初始条件。',
    result:
      '同一策略的最高检查点成功率为 0.98，最后 10 个检查点的均值为 0.92。只摘取斜线前的数会隐去训练末段的差异。',
    locator: 'v5 p.7 表 2 Square/ph，统计定义见同页表 1 注，动作空间见 p.8 §5.2',
    limitations: '迭代采样需要时间。原文中部分基线采用速度控制，无法从该表分离动作空间与生成方法各自的贡献。',
    tabletop: '用俯视轨迹检查绕行方向在每次重规划时是否反复切换，同时记录图像时间戳与实际执行起点。',
    connections: '可与 ACT 比较重叠预测的处理方式。π₀ 的连续动作块使用流匹配，训练目标有别。',
    related: ['act', 'pi0'],
    question: '固定采样步数和数据，在托盘变向时缩短执行段，末端误差与停顿次数会如何变化？',
  },
  {
    key: 'openvla',
    method: 'OpenVLA',
    background: '把通用视觉语言模型改成机器人策略，还要决定如何表示动作、混合不同平台数据以及在有限显存下运行。',
    problem: '量化后任务表现下降，是动作预测本身变差，还是观测到执行的节拍改变了？',
    principle:
      '以 Prismatic 为底座，拼接 DINOv2 和 SigLIP 图像特征，将各动作维度离散为语言模型词元。推理后按目标数据集统计量还原连续动作。',
    innovation: '开放权重和适配流程，并补做阻塞控制实验，追查量化带来的性能变化。',
    conditions:
      'BridgeData V2 的 WidowX 真机，A5000，8 个任务各 10 次，按论文允许部分得分。先非阻塞运行，再用阻塞控制削弱推理速度差异。',
    result:
      '非阻塞时 bfloat16、int8、int4 的平均得分依次为 71.3%、58.1%、71.9%。阻塞对照中依次为 70.0%、74.4%、68.8%，作者报告误差条重叠。',
    locator: '§5.3 表 2 与 p.11，附录 B.1.1、p.26 表 5，pp.34–35 阻塞控制及表 11',
    limitations: '结果支持检查控制节拍这一解释。误差条重叠无法证明精度等效，换设备或动作频率后需重测。',
    tabletop: '让模拟杯子在观测后继续移动。分别记录推理耗时、动作生效时观测已过去多久，以及夹爪与杯心偏差。',
    connections:
      '采用 RT-2 的动作编码思路。Open X-Embodiment 混合训练中，DROID 在最后三分之一阶段被移除，见 §3.3 与表 3 注。',
    related: ['rt2', 'oxe', 'droid', 'libero'],
    question: '固定控制周期后单独增加图像传输延迟，抓取偏差仍会随模型精度变化吗？',
  },
  {
    key: 'pi0',
    method: 'π₀',
    background: '整理餐桌既要按类别选择物体，又要平滑地完成连续操作。整件事可能只完成一部分。',
    problem: '如何让预训练视觉语言能力参与连续控制，并区分通用预训练和专项后训练的作用？',
    principle:
      '用 PaliGemma 初始化视觉语言骨干，加入处理机器人状态和动作的专用网络。流匹配学习从噪声到目标动作块的速度场，推理时积分得到连续序列。',
    innovation: '把多平台预训练和高质量专项数据后训练分开考察，动作生成与图文处理在同一模型中协作。',
    conditions:
      '直接给出指令，比较同一论文中不同训练步数的预训练策略，在双臂叠衣、UR5e 收桌与装袋等真机任务上按任务进度评价。',
    result:
      '图 7 中完整训练版本在各列任务的平均进度均高于较早检查点。按物品逐件计分时，即使最后一件未放好也能获得部分分数。',
    locator: 'v4 pp.7–8 图 6–7，p.17 Table bussing 评分例，§VII 讨论',
    limitations: '预训练混合比例未被系统分解。小模型的容量也改变了，不能将差距全归于视觉语言预训练。',
    tabletop: '多个杯子逐个计分时，同时报告全部放稳的回合比例，避免多次漏放最后一只杯子仍得到高均分。',
    connections: '数据包含 OXE、BridgeData V2 与 DROID。论文比较 OpenVLA，但模型初始化来源是 PaliGemma。',
    related: ['openvla', 'bridge', 'droid', 'oxe'],
    question: '保持场景分布和回合数相同，按杯子计分与按整盘计分会暴露哪些不同的失败？',
  },
];

export const paperNotes = notes.map((note) => ({
  ...note,
  nodeId: 'node-ecosystem-' + note.key,
  referenceId: 'ref-' + note.key,
  codeId: 'ref-' + note.key + '-code',
  review: '待作者复核' as const,
}));

// 由调用方传入公共索引，避免内容目录相互加载。
type Citation = {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  venue: string;
  url: string;
  version: string;
  arxivId: string | null;
  scope: string;
  locator: string;
  publicationUrl?: string;
};
export function getPaperCards(registry: Citation[]) {
  const byId = new Map(registry.map((r) => [r.id, r]));
  return paperNotes.map((note) => {
    const ref = byId.get(note.referenceId);
    const code = byId.get(note.codeId);
    if (!ref?.arxivId || !code || !ref.year) throw Error('论文卡缺少题录或实现 ' + note.key);
    return {
      ...note,
      title: ref.title,
      authors: ref.authors,
      year: ref.year,
      venue: ref.venue,
      url: ref.url,
      pdfUrl: 'https://arxiv.org/pdf/' + ref.arxivId + ref.version,
      publicationUrl: ref.publicationUrl,
      codeUrl: code.url,
      version: ref.version,
      readingScope: ref.scope + '。' + ref.locator,
    };
  });
}
