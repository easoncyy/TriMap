# TriMap · 光谱视觉组件

集成版沿用原版的天文台题字、星云、星环和晶体。首页三个星群分别进入领域、生态和认知地图。Next 与 Cloudflare Pages 使用相同的视觉组件。原星群入口保留在 `/?gateway=classic`，共享样例在 `/map/?atlas=official`，两者均可独立访问。

## 本地复现

使用 Node 24。终端一在本分支根目录启动临时数据服务。

```sh
npm ci
npm run build
ATLAS_DB_FILE="$(mktemp -d)/atlas.sqlite" npm run start -- --port 3217
```

在 3217 端口访问正式应用，按 [集成验收流程](../../../docs/trimap-v2/INTEGRATION.md) 运行浏览器回归。将 TRIMAP_STUDY_ORIGIN 设为 http://127.0.0.1:3217 以匹配上面的端口。旧版 preview.mjs 是专项的独立演示工具，正式验收以应用路由为准。

## 接入约定

从 `src/components/visual/index.ts` 导入。镜头 ID 沿用 `domain / ecology / cognition`。VisualProps 取自原有 course-interfaces.ts。没有新增内容 ID、关系或数据库字段。

| 位置 | 导出和参数 | 责任 |
| --- | --- | --- |
| 首页 | ObservatoryHome，接受可选 counts、mapPath、cupJourney、reducedMotion、loadCounts(signal) | 推荐向首屏直接传 countPublished(已发布图谱)。缺省请求 G65，失败显示横线及提示。保留原站其他图谱与管理入口。 |
| 地图外层 | ObservatoryFrame，传 lens、reducedMotion、children、可选 addedNodeIds | 包裹 Atlas。addedNodeIds 为明确新增的节点 ID 集合。只有变更记录而无法判定新增时省略，不推断新增。 |
| Atlas 的 nodeTypes 和 edgeTypes | KnowledgePrism、RoutingMirror、SpectralEdge | 在 Atlas 的导入处切换。保留原 OpticalNodes、SpectralEdge 文件供包装器复用。React Flow 持有布局和选中状态。 |
| 阅读或独立实验页 | ReadingSurface，传 VisualProps、title、children、可选 mapHref | 子组件已有一级标题时传空 title。地图内已有 Frame 的局部阅读样式，无须叠加页面导航。 |
| Agent 5 | useCourseInteractions 的 tools、KnowledgeCard、onLocate、onStep | 样式识别 data-study-view、data-journey、data-compare、data-reading-section、data-research-record、data-added。状态和导航仍由宿主管理。 |
| 研究资料 | PaperCard、QuestionCard、ExperimentReport 传 item，Timeline 传 items 和可选 onLocate | 保留阅读深度、实验类型、条件、附件和复核状态。MaterialKey 可用于图例。 |

首屏的计数以图谱节点、关系和目录中 paper 条目为准。缺少文献目录时，旧卡片仅统计可识别链接，对 arXiv 的 PDF、摘要和版本去重。实验只计 completed 且有结果的记录。初次建立 G65 时，课程图谱有 119 个节点、283 条关系、47 条论文来源和 1 份模拟实验报告。已有数据库以已发布内容为准。计数不表示全文已读或经过真机验证。

## 星云与交互

- 首页与图谱共用 public/optical 的 sky、nebula-far 和 nebula-near。题字沿用故障宋，领域用冰蓝、生态用薄荷绿、认知用琥珀色。首页星群用于分流，工作区中只呈现实际知识关系。
- 桌面沿用 GraphCanvas 的玻璃渲染。拖动、触屏及无 WebGL 时使用具有相同棱面的 SVG。减少动态时停用漂移并保留静态星云。触屏使用静态近景，减少图层重绘。
- G65 色散图谱首次生成和显式自动布局区分横屏与窄竖屏，折射与其他图谱保留原布局。旋转设备不会重置已保存位置。远景只显示可容纳的标签，优先保留选中项。折叠的关系镜以较淡的光线标识，仍可独立拖动。
- 全局搜索、学习路线、实验室、研究中心和节点阅读沿用同一套配色与排版。窄屏通过右上角管理按钮展开分享与图谱管理。

## 字体与验证

首页题字仅加载两个 TriMap Nebula Title 子集。使用 FontTools 从仓库已有的 Spectrum Glitch Serif 生成，原许可与归属见 [SIL OFL](../../../public/optical/type/glitch-serif-OFL.txt) 和 [字体说明](../../../docs/design/typography.md)。取 glitch-serif-ui.woff2 中的「面向机器人操作的具身视觉能」和 glitch-serif-extra-3.woff2 中的「智」，保留原字形与版权信息，修改派生字体名称，分别输出 nebula-headline.woff2 和 nebula-zhi.woff2。对应的 unicode-range 位于 observatory.module.css。主页外仍按原字体角色加载，MiSans 文件保持原样。

本地 Chromium 首页性能复测在桌面与手机均请求约 45 KiB 字体。脚本仍提醒 JavaScript、CSS 体积和窄屏背景图尺寸。版式按单屏星图交互设计，保留双行品牌、错位星群和同屏统计。浏览器测试覆盖 320px 的入口名称、静态星云、初始标签避让、拖动对象命中和学习链接恢复。触屏模拟无法替代实体设备和 Safari 验收。
