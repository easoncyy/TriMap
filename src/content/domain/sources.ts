import type { Reference } from '../contract.ts';

// 2026-12-12 定点查阅。定位符随段落保留，阅读等级只记实际下限。
function source(
  key: string,
  title: string,
  url: string,
  locator: string,
  type: Reference['type'] = 'official',
  year?: number,
) {
  const record: Reference = {
    id: 'ref-domain-' + key,
    title,
    url,
    type,
    ...(year ? { year } : {}),
    reading: type === 'paper' && key !== 'visual-servo' ? '摘要已阅读' : '来源已核对',
  };
  return { ...record, locator };
}
function paper(key: string, title: string, arxiv: string, locator = '摘要') {
  return source(
    key,
    title,
    'https://arxiv.org/abs/' + arxiv,
    locator,
    'paper',
    2000 + Number(arxiv.slice(0, 2)),
  );
}

const local = {
  pick: source(
    'mit-pick',
    'MIT · Basic Pick and Place',
    'https://manipulation.mit.edu/pick.html',
    '第 3 章，空间变换与抓放轨迹',
  ),
  mitpose: source(
    'mit-pose',
    'MIT · Geometric Pose Estimation',
    'https://manipulation.mit.edu/pose.html',
    '第 4 章，相机与距离传感',
  ),
  planning: source(
    'mit-planning',
    'MIT · Motion Planning',
    'https://manipulation.mit.edu/trajectories.html',
    '第 6 章，碰撞约束与 RRT',
  ),
  odd: source(
    'nist-odd',
    'NIST · Feature Description for Assessing Autonomous Vehicle Performance',
    'https://www.nist.gov/publications/feature-description-assessing-autonomous-vehicle-performance',
    '摘要，车辆适用条件的类比',
  ),
  nist: source(
    'nist-response',
    'NIST · Department of Homeland Security Response Robot Performance Standards',
    'https://www.nist.gov/programs-projects/department-homeland-security-response-robot-performance-standards',
    '应急机器人测试维度',
  ),
  hri: source(
    'nist-hri',
    'NIST · Performance of Human-Robot Interaction',
    'https://www.nist.gov/programs-projects/performance-human-robot-interaction',
    '项目概览，交接方案另需验证',
  ),
  behavior: source('behavior', 'BEHAVIOR', 'https://behavior.stanford.edu/', '日常活动与任务定义'),
  resnet: paper('resnet', 'Deep Residual Learning for Image Recognition', '1512.03385'),
  vit: paper('vit', 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale', '2010.11929'),
  fcn: paper('fcn', 'Fully Convolutional Networks for Semantic Segmentation', '1411.4038'),
  depth: paper('depth-anything-v2', 'Depth Anything V2', '2406.09414v2', 'v2，相对逆深度与米制微调段落，§7.3'),
  rgbd: source(
    'open3d-rgbd',
    'Open3D 0.19 · RGBD images',
    'https://www.open3d.org/docs/0.19.0/tutorial/geometry/rgbd_image.html',
    'RGBDImage 的配准和分辨率条件',
  ),
  projection: source(
    'open3d-projection',
    'Open3D 0.19 · PointCloud',
    'https://www.open3d.org/docs/0.19.0/python_api/open3d.geometry.PointCloud.html',
    'create_from_depth_image 的轴向深度反投影',
  ),
  reconstruction: source(
    'open3d-integration',
    'Open3D 0.19 · RGBD integration',
    'https://www.open3d.org/docs/0.19.0/tutorial/pipelines/rgbd_integration.html',
    'TSDF volume integration',
  ),
  opencv: source(
    'opencv-calibration',
    'OpenCV 4.13.0 · Camera Calibration and 3D Reconstruction',
    'https://github.com/opencv/opencv/blob/4.13.0/modules/calib3d/include/opencv2/calib3d.hpp#L52-L110',
    'calib3d.hpp，针孔投影与内外参',
    'code',
  ),
  oval: paper(
    'oval-prompt',
    'OVAL-Prompt: Open-Vocabulary Affordance Localization for Robot Manipulation through LLM Affordance-Grounding',
    '2404.11000',
  ),
  grasp: paper(
    'contact-graspnet',
    'Contact-GraspNet: Efficient 6-DoF Grasp Generation in Cluttered Scenes',
    '2103.14127v1',
  ),
  servo: source(
    'visual-servo',
    'Visual Servo Control, Part I: Basic Approaches',
    'https://www-cvr.ai.uiuc.edu/~seth/ResPages/pdfs/ChaHut06.pdf',
    '式 (1) 至基础控制律、点特征交互矩阵',
    'paper',
    2006,
  ),
  imitation: paper(
    'robomimic',
    'What Matters in Learning from Offline Human Demonstrations for Robot Manipulation',
    '2108.03298v2',
  ),
  dagger: source(
    'dagger',
    'A Reduction of Imitation Learning and Structured Prediction to No-Regret Online Learning',
    'https://proceedings.mlr.press/v15/ross11a.html',
    '摘要，学习策略诱导的观测分布',
    'paper',
    2011,
  ),
  lerobot: source(
    'lerobot-il',
    'LeRobot · Imitation Learning on Real-World Robots',
    'https://huggingface.co/docs/lerobot/en/il_robots',
    '采集、训练与评测流程',
  ),
  ppo: paper('ppo', 'Proximal Policy Optimization Algorithms', '1707.06347'),
  dreamer: paper('dreamer', 'Dream to Control: Learning Behaviors by Latent Imagination', '1912.01603'),
  ragNlp: paper('rag', 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks', '2005.11401'),
  llava: paper('llava', 'Visual Instruction Tuning', '2304.08485'),
  randomization: paper(
    'domain-randomization',
    'Domain Randomization for Transferring Deep Neural Networks from Simulation to the Real World',
    '1703.06907',
  ),
  trt: source(
    'tensorrt-best-practices',
    'TensorRT · Best Practices',
    'https://docs.nvidia.com/deeplearning/tensorrt/latest/performance/best-practices.html',
    'Performance Benchmarking 与内存监测',
  ),
  batch: source(
    'triton-batchers',
    'Triton · Batchers',
    'https://docs.nvidia.com/deeplearning/triton-inference-server/user-guide/docs/user_guide/batcher.html',
    'Dynamic Batcher，max_queue_delay_microseconds',
  ),
  quant: source(
    'tensorrt-quantization',
    'TensorRT · Working with Quantized Types',
    'https://docs.nvidia.com/deeplearning/tensorrt/latest/inference-library/work-with-quantized-types.html',
    'INT8 与 Quantization Schemes',
  ),
  ros: source(
    'ros2-design',
    'ROS 2 · Introduction to Real-time Systems',
    'https://design.ros2.org/articles/realtime_background.html',
    'Deadline 与调度、内存分配',
  ),
  detrApi: source(
    'detr-api',
    'Transformers · DETR',
    'https://huggingface.co/docs/transformers/en/model_doc/detr',
    '对象检测输出接口',
  ),
  maskApi: source(
    'maskrcnn-api',
    'Torchvision · maskrcnn_resnet50_fpn',
    'https://docs.pytorch.org/vision/stable/models/generated/torchvision.models.detection.maskrcnn_resnet50_fpn.html',
    '实例分割模型与推理接口',
  ),
  groundApi: source(
    'grounding-dino-api',
    'Transformers · Grounding DINO',
    'https://huggingface.co/docs/transformers/en/model_doc/grounding-dino',
    '文本条件检测用例',
  ),
  dinoApi: source(
    'dinov2-api',
    'Transformers · DINOv2',
    'https://huggingface.co/docs/transformers/en/model_doc/dinov2',
    '特征提取接口',
  ),
  okProject: source('ok-robot-project', 'OK-Robot · 项目页', 'https://ok-robot.github.io/', '开放知识系统集成'),
  vlaProject: source('openvla-project', 'OpenVLA · 项目页', 'https://openvla.github.io/', '模型概览和任务范围'),
  policyProject: source(
    'diffusion-project',
    'Diffusion Policy · 项目页',
    'https://diffusion-policy.cs.columbia.edu/',
    '动作扩散与滚动执行',
  ),
  actGuide: source(
    'act-guide',
    'LeRobot · ACT',
    'https://huggingface.co/docs/lerobot/en/act',
    '动作块与时间集成',
  ),
  ahaCode: source(
    'aha-code',
    'NVlabs/AHA',
    'https://github.com/NVlabs/AHA',
    'README，FailGen 与失败解释',
    'code',
  ),
};

// 公共论文与认知组已有条目仅保留 ID 和阅读定位，不注册第二份实体。
// 未合入公共目录时，卡片同样展示原始出处。合入后按 ID 绑定结构化链接。
function cite(id: string, title: string, location: string, locator = '摘要') {
  const url = location.startsWith('https:') ? location : 'https://arxiv.org/abs/' + location;
  return { id, title, url, locator };
}
export const shared = {
  rag: cite('ref-embodiedrag', 'EmbodiedRAG', '2410.23968v1'),
  detr: cite('ref-detr', 'DETR', '2005.12872v3'),
  coco: cite('ref-coco', 'Microsoft COCO', '1405.0312v3', '数据集范围'),
  clip: cite('ref-clip', 'CLIP', '2103.00020v1', '图文预训练'),
  grounding: cite('ref-grounding-dino', 'Grounding DINO', '2303.05499v5'),
  sam: cite('ref-sam', 'Segment Anything', '2304.02643v1'),
  dino: cite('ref-dinov2', 'DINOv2', '2304.07193v2'),
  point: cite(
    'ref-open3d',
    'Open3D · Point cloud',
    'https://www.open3d.org/docs/release/tutorial/geometry/pointcloud.html',
    '体素与平面分割',
  ),
  pose: cite('ref-foundationpose', 'FoundationPose', '2312.08344v2', '§3–4，附录参考图像构建'),
  vla: cite('ref-openvla', 'OpenVLA', '2406.09246v3', '§3，动作离散化'),
  libero: cite(
    'ref-libero-guide',
    'LeRobot · LIBERO',
    'https://huggingface.co/docs/lerobot/en/libero',
    '相对与绝对控制模式',
  ),
  policy: cite('ref-diffusion', 'Diffusion Policy', '2303.04137v5', '§2，滚动时域控制'),
  act: cite('ref-act', 'ACT', '2304.13705v1', 'Action Chunking and Temporal Ensemble'),
  droid: cite('ref-droid', 'DROID', '2403.12945v2'),
  mask: cite('ref-cognition-mask', 'Mask R-CNN', '1703.06870v3', 'arXiv v3 摘要'),
  ok: cite('ref-cognition-ok', 'OK-Robot', '2401.12202'),
  retry: cite(
    'ref-cognition-retry',
    'Robustness via Retrying',
    'https://proceedings.mlr.press/v87/ebert18a.html',
  ),
  async: cite(
    'ref-cognition-async',
    'LeRobot · Asynchronous Robot Inference',
    'https://huggingface.co/blog/async-robot-inference',
    '动作队列合并与客户端架构',
  ),
  failure: cite('ref-cognition-aha', 'AHA', '2410.00371v1', 'arXiv v1 §3–5，Binary Success 的定义'),
};

export const sources = { ...local, ...shared };
export type SourceKey = keyof typeof sources;
export const references: Reference[] = Object.values(local).map(({ locator, ...record }) => record);
