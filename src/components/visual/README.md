# TriMap · 光谱视觉组件

首页依次展示 G65 的研究问题、三张地图和延迟模拟。Next 与 Cloudflare Pages 使用相同的视觉组件，访问正式星图时保留 atlas、lens 和 focus。原星群入口保留在 `/?gateway=classic`，共享样例仍在 `/map/?atlas=official`。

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
| 首页 | ObservatoryHome，接受可选 counts、mapPath、cupJourney、reducedMotion、loadCounts(signal) | 正式路由仅传 startAtMap，首页和星图复用一次 G65 已发布快照。独立静态演示可传 counts 或 loadCounts 跳过在线星图。 |
| 地图外层 | ObservatoryFrame，传 lens、reducedMotion、children、可选 addedNodeIds | 包裹 Atlas。addedNodeIds 为明确新增的节点 ID 集合。只有变更记录而无法判定新增时省略，不推断新增。 |
| Atlas 的 nodeTypes 和 edgeTypes | KnowledgePrism、RoutingMirror、SpectralEdge | 在 Atlas 的导入处切换。保留原 OpticalNodes、SpectralEdge 文件供包装器复用。React Flow 持有布局和选中状态。 |
| 阅读或独立实验页 | ReadingSurface，传 VisualProps、title、children、可选 mapHref | 子组件已有一级标题时传空 title。地图内已有 Frame 的局部阅读样式，无须叠加页面导航。 |
| Agent 5 | useCourseInteractions 的 tools、KnowledgeCard、onLocate、onStep | 样式识别 data-study-view、data-journey、data-compare、data-reading-section、data-research-record、data-added。状态和导航仍由宿主管理。 |
| 研究资料 | PaperCard、QuestionCard、ExperimentReport 传 item，Timeline 传 items 和可选 onLocate | 保留阅读深度、实验类型、条件、附件和复核状态。MaterialKey 可用于图例。 |

首屏的计数以图谱节点、关系和目录中 paper 条目为准。缺少文献目录时，旧卡片仅统计可识别链接，对 arXiv 的 PDF、摘要和版本去重。实验只计 completed 且有结果的记录。初次建立 G65 时，课程图谱有 119 个节点、283 条关系、47 条论文来源和 1 份模拟实验报告。已有数据库以已发布内容为准。计数不表示全文已读或经过真机验证。

## 星云与交互

- 首页由 Atmosphere 叠加月面与轨道。light-field.ts 以本地星云纹理绘制动态光流，指针余辉同步到标题。无 WebGL 2 时保留静态底图和可用的文字入口。小屏单独加载较小的月面和星云贴图。
- Dispersion 中的三个链接直接打开地图。AccretionDisk 在进入视口时从星尘聚合成吸积盘，悬停或用键盘聚焦链接可切换颜色。系统减少动态或手动暂停时直接显示展开形态。首页和工作台共享浏览器动效选择，标签页隐藏时停止绘制。
- 首页打开时，Moonrise 从整个首屏铺开低饱和流体，约 2.4 秒后沿向光月缘散去，离屏或结束就释放临时画布。LunarSphere 根据鼠标在球面上水平移动的距离旋转月面，离开后恢复自转。星图轻扫只转月球，拖动会转动知识卡片。触屏保留横拖和纵向滚动。着色器与 Canvas 降级渲染器共用 [月面材质](../../../public/visual/lunar-sources.md)。启用减少动态或暂停时，跳过凝聚，保留主动操作。
- 标准 G65 链接进入 OrbitAtlas。月球和知识卡片沿同一角度旋转。OrbitStage 只更新可见站点的投影，松手后才写入焦点。上下滑动仍由浏览器滚动页面。首页、三张地图、学习路线与实验室共用导航和暂停偏好。
- 带 view=graph、mode、edge、root 或 all 的链接继续打开关系工作台。个人图谱与共享样例始终保留原入口。星图中的关系图谱链接保留当前地图及知识点。工作台可通过左上角返回星图或首页。
- 首页的推理延迟滑块调用已有模拟模块的 ideal 和 sample，固定匀速直线、无噪声、沿用历史位置。仅改变本页演示，不写入实验结果或改动实验室参数。
- 桌面沿用 GraphCanvas 的玻璃渲染。拖动、触屏及无 WebGL 时使用具有相同棱面的 SVG。减少动态时停用漂移并保留静态星云。触屏使用静态近景，减少图层重绘。
- G65 色散图谱首次生成和显式自动布局区分横屏与窄竖屏，折射与其他图谱保留原布局。旋转设备不会重置已保存位置。远景只显示可容纳的标签，优先保留选中项。折叠的关系镜以较淡的光线标识，仍可独立拖动。
- 全局搜索、学习路线、实验室、研究中心和节点阅读沿用同一套配色与排版。窄屏通过右上角管理按钮展开分享与图谱管理。

## 背景音乐

《静海》是为 TriMap 合成的两分钟立体声循环曲。琴音、弦乐、玻璃泛音与混响均为程序合成，无外部录音采样。音频位于 [public/audio/mare.mp3](../../../public/audio/mare.mp3)。Next 和 Pages 入口各挂载一次 Soundtrack，页面内的 MusicButton 共用同一个播放器。

新开标签页默认尝试播放并淡入。浏览器拒绝时，首次点击、轻触或按键会重试。右上角声波按钮可手动关闭音乐，刷新和站内跳转都保留静音。静音选择和播放进度分别保存在当前标签页的 sessionStorage（`trimap-soundtrack` 和 `trimap-mare-position`）。后台标签页暂停。声音和动效分别控制，开启减少动态仍可听音乐。禁用存储时仍可在当前页面控制音乐。

[音乐回归](../../../tests/soundtrack-browser.test.ts) 沿用项目浏览器测试的环境变量，覆盖允许和限制自动播放两种策略、实验室往返、关闭后刷新和手动恢复。

## 图像、字体与验证

- 月面由 [NASA's Scientific Visualization Studio 的 CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/) 生成。使用 LRO 的 LROC 颜色图和 LOLA 高程数据，在球面上计算侧向光照，另加光谱色。原始数据文件为 lroc_color_16bit_srgb_4k.tif 和 ldem_16_uint.tif。luna.webp 与 luna-small.webp 是美术渲染。
- aurora、veil 和 stars 分别为首页星云、低亮度图谱星云与恒星层。使用分形噪声、变形亮带及带种子的星点程序生成。三张图和棱镜图标均在 public/visual，首页无外部图片或字体请求。
- 标题为本地 Bodoni Moda Italic。字体来源与许可见 [SIL OFL](../../../public/visual/Bodoni-OFL.txt)。中文优先使用系统无衬线字体。
- 测试见 [浏览器回归](../../../tests/interaction-browser.test.ts)。检查键盘与触摸导航、减少动态、延迟读数、星云与标签避让、节点和镜子独立拖动、分享恢复及学习入口。实际设备上的帧率需单独测量。
