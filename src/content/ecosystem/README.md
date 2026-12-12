# 生态地图与公共文献索引

这份内容围绕“看对了杯子，为什么仍会放错”组织。阅读时先分清论文测量的对象，再判断它能否解释抓放失败。下列解读由 AI 辅助整理，待作者复核。没有运行论文模型或开展实机验证。

## 八张论文卡的复查入口

每行链接指向实际核读版本。年份按 arXiv 首次提交记录，正式发表时间另见参考库的 venue。表格和页码随版本固定。

| 论文与公共 ID | 核读位置 | 放回桌面抓放时要追问什么 |
| --- | --- | --- |
| [DETR](https://arxiv.org/pdf/2005.12872v3) · ref-detr | 表 1 | 总体 AP 会不会掩盖远处小杯子的漏检？ |
| [CLIP](https://arxiv.org/pdf/2103.00020v1) · ref-clip | 图 4、5 | 换掉背景或提示措辞，模型还会选同一只杯子吗？ |
| [Grounding DINO](https://arxiv.org/pdf/2303.05499v5) · ref-grounding-dino | 表 2 与 ‡ 注 | 模型训练时是否已接触目标数据集？ |
| [SAM](https://arxiv.org/pdf/2304.02643v1) · ref-sam | 图 9a 与第 19 页 | 是模型自己选了轮廓，还是借助标注选出了最好的一个？ |
| [ACT](https://arxiv.org/pdf/2304.13705v1) · ref-act | 表 I 与附录 F | 接触之后，哪一步最容易失败？ |
| [Diffusion Policy](https://arxiv.org/pdf/2303.04137v5) · ref-diffusion | 表 1、2 与图 5 | 选最佳检查点会不会掩盖执行波动？数字取扩展稿，RSS 版另列。 |
| [OpenVLA](https://arxiv.org/pdf/2406.09246v3) · ref-openvla | 表 2、5、11 与附录 B、E | 改变量化精度时，控制节拍是否也变了？ |
| [π₀](https://arxiv.org/pdf/2410.24164v4) · ref-pi0 | 图 7 与第 17 页 | 逐件计分会不会掩盖一整盘没有放完？ |

## 来源覆盖与限制

24 篇论文均取得 PDF。上述 8 篇及 RT-1、RT-2、Open X-Embodiment、LIBERO、BridgeData V2、DROID、FoundationPose、EmbodiedRAG 选读正文。COCO、Dex-Net 2.0、RLBench、ManiSkill、CALVIN、检测器 DINO、SigLIP、DINOv2 只据题录和摘要。无一标记为全文通读。另有 21 个官方仓库、5 篇文档、2 个数据页、1 个模型页、1 个项目页。滚动资源不虚填出版年份，未核准的 DOI 留空。

不能从这些条件推算本组桌面的成功率、不同控制栈的速度收益或跨论文模型名次。尚未确认 RT-2 完整开放权重。作者需复核原文数字、评分条件、抓放解释和实验建议。文献证据的 verification 保留未验证，表示本项目没有独立复现。

## 接入

两个 index.ts 默认导出独立 ContentModule。新节点用 node-ecosystem-，新关系用 rel-ecosystem-，论文论断、证据和问题分别用 claim-ecosystem-、ev-ecosystem-、rq-ecosystem-。扩展已有 lerobot、libero、infra、infra-ros、app-droid、app-embodiedrag。58 条关系含 40 条生态内关系和 18 条跨图关系。详见 [关系定义](./relations.ts)。使用论文 ID 查找题录，避免按标题匹配。

```ts
import { referenceRegistry, references, reuseReferences } from '@/content/references';
import { getPaperCards, timeline, timelineLinks, withLaboratory } from '@/content/ecosystem';

const cards = getPaperCards(referenceRegistry);
const historyView = { events: timeline, links: timelineLinks };
```

- referenceRegistry 保存完整字段，references 供严格契约使用。每个论文条目对应唯一固定版本，额外提供 8 个发表入口。更新题录后从仓库根运行 `node src/content/references/legacy.ts > src/content/ecosystem/legacy.ts`，同步旧阅读面板的链接与短题录。测试会检查一致性。
- Supervisor 聚合时，可将 references 传给 createCognition，并把公共及认知题录传给 createDomainModule。如领域模块仍独立登记 EmbodiedRAG，使用 `reuseReferences(domain, {'ref-domain-embodiedrag':'ref-embodiedrag'})`。它返回副本，版本冲突会中止。
- 实验模块合入后可用 `withLaboratory(experiments.experiments ?? [])` 替换生态默认模块，按现有 ID 关联 exp-a、exp-b、exp-c。勿同时注册两份。独立状态保留建议文字。跨库关系可读 paperLinks、ecosystemLinks、laboratoryLinks。时间轴与论文卡面板由 Supervisor 接线。
- [ROS 2 实时编程教程](https://docs.ros.org/en/rolling/Capabilities/Motion-planning/Real-Time-Programming.html) 对应 ref-ros-realtime。原 Tutorials/Demos 路径返回 404，请由 Supervisor 审核旧来源的替换。本分支保留旧正文和来源。
## 从正式图谱跳转

在交互模块接入后，宿主可按当前课程快照建立导航。仅在 G65 入口调用。使用 `graph.research.references` 解析当前来源时，不要将其当作含版本和阅读范围的完整 `referenceRegistry` 传给 `getPaperCards`。

```ts
import { useMemo } from 'react';
import { useCourseInteractions, type CourseOptions } from '@/components/journey';
import { getEcosystemNavigation } from '@/content/ecosystem';

function useCourseReader(options: CourseOptions) {
  const { atlasId, graph } = options;
  const nav = useMemo(
    () => atlasId === 'g65' && graph ? getEcosystemNavigation(graph) : undefined,
    [atlasId, graph],
  );
  const ui = useCourseInteractions({ ...options, graph: nav?.studyGraph ?? graph });
  return { nav, ui };
}
```

- 在点击回调中调用 `ui.onVisit(p.evidence)` 查看原文定位。每个 `nav.papers` 条目还提供 `node`、`paper`、`code` 和 `question`，均可直接传给 onVisit。展示定位用 `p.locator`。完整论文卡按 `key` 匹配。
- `nav.events` 的 `id` 仅用于时间轴。点击事件调用 `ui.onVisit(event.node)`，点击其来源传 `event.references[i]`。OpenVLA 首稿与 v3 是两个事件，落在同一节点。
- `nav.links` 的 `from`、`to` 按时间排列。10 条有实质依据的连线可用 `if (link.relation) ui.onVisit(link.relation)` 打开原方向的关系镜。3 条仅表示时间先后，分别是 Dex-Net 2.0 到 RT-1、CLIP 到 Grounding DINO、OpenVLA 到 π₀。最后一对另有论文比较关系，不能用来表示继承。
- `studyGraph` 仅供阅读。关系镜从 `ui.study.edgeById` 取带引用的对象。保存、编辑与导出继续使用原图。缺少研究目录时导航列表为空，固定版本不符或关系被改写时跳过相应入口。技术事件不写入研究记录。
