# TriMap · 光谱视觉组件

基于 `d0320c1`。交付范围是视觉组件、纹理、局部样式和单元测试。首页、Atlas、Agent 5 的交互状态、权限与数据库仍由原模块维护。正式入口和 Cloudflare 由 Supervisor 接入。

## 本地复现

使用 Node 24。终端一在本分支根目录启动临时数据服务。

```sh
npm ci
npm run build
ATLAS_DB_FILE="$(mktemp -d)/atlas.sqlite" npm run start -- --port 3217
```

终端二启动只允许 GET、HEAD 的本地展示服务。

```sh
node src/components/visual/preview.mjs --peers
```

打开 [首页](http://127.0.0.1:3216/)、[星图](http://127.0.0.1:3216/map/?atlas=g65&lens=domain&focus=task)、[材质](http://127.0.0.1:3216/materials/)、[路线](http://127.0.0.1:3216/map/?atlas=g65&journey=journey-cup&step=1)、[实验室](http://127.0.0.1:3216/map/?atlas=g65&study=lab)、[比较](http://127.0.0.1:3216/map/?atlas=g65&study=compare) 和 [时间轴](http://127.0.0.1:3216/map/?atlas=g65&study=research)。

- 预览用现有 tsx 依赖中的 esbuild 在内存中替换 Atlas 的节点和边导入。两个 JSX 入口和 preview.mjs 仅供本地验证，不要注册为线上接口。
- `--peers` 在当前工作树根的上两级寻找 `trimap-v2-{interaction,experiments,cognition}/TriMap`，只读加载各自的组件、路线、实验和研究记录。使用当时的本地进度，其他分支修改后需要重启预览。不会写入图谱或更改审核状态。
- 不传该参数时使用本仓库模块。纯基线上首页、三图、材质可独立运行，学习入口展示抓放任务，研究页显示已有记录或空状态。实验交互需要实验分支，路线、比较与知识卡交互需要 Agent 5。
- 3216 用于预览，也可设置 VISUAL_PORT。预览禁止提交登录、反馈或维护请求。正式接线沿用原有鉴权。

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

首屏的计数以图谱节点、关系和目录中 paper 条目为准。缺少文献目录时，旧卡片仅统计可识别链接，对 arXiv 的 PDF、摘要和版本去重。实验只计 completed 且有结果的记录。联调预览为 61 个节点、94 条关系、20 个可识别论文来源和 1 份实验报告。计数不表示论文已精读或实验已通过真机验证。课程作者需核对来源分类、模拟实验和研究记录。

## 视觉与动态

软件类研究图谱以提问引导阅读。深空底色压低噪声，金色标记主光源，青、紫、琥珀对应三张地图。首页用项目展示字体和自绘 SVG，正文用无衬线，实验数值用等宽。桌面与竖屏星空由分形噪声和点星程序生成，运行时直接使用 WebP。未引入第三方图片或新增运行依赖。

- 远景强调分支与焦点邻接，沿用宿主碰撞求解、标签引导线和折叠逻辑。缩放 0.4 起进入中景，0.65 起显示细节。焦点光路只遍历真实可见的镜面分段，不更改关系方向或图谱坐标。
- 首页与阅读页共享原星云暂停偏好，低并发设备默认暂停首屏动画。尊重系统减少动态、慢刷新和页面隐藏。地图沿用原画布暂停控制及可见性判断。实验播放和单步仍由实验室控制。
- 窄屏收起导航和管理入口，长文保留滚动，比较表保留列标题。390 宽远景默认只有 3 个可见标签，其他名称可通过放大、选中或列表读取。

## 验收记录

类型检查、96 项测试、Next.js 构建通过。另在临时副本构建加载首页、地图外层和材质图例的 Next 页面，验证 CSS Modules 可编译。内容校验有 18 条基线提醒、0 阻塞，部分节点正文、摘要重合或缺少出处，未代写研究内容。

Chromium 在 1440×900、1366×768、1280×800、1024×768、768×1024、390×844 分别截图检查首页、地图、全文、路线第 1 和第 3 站、实验室、时间轴、两节点比较。上述地图静止截图中可见标签包围盒相交为 0。1440 画布高 697px，线上对照约 574px。另测棱镜和关系镜独立拖动、关系详情、色散与折射、自动布局、三图切换、缩放、暂停及系统减少动态、触屏导航、实验滑杆与单步。未覆盖所有拖动位置、真实低端手机、Safari 或生产部署。新增节点高亮还需接入确切版本差异数据验证。

首页性能脚本在两个尺寸各测三轮，0 失败、0 警告。桌面和手机的本机相对 LCP 分别为 716、720 ms，无长任务。结果针对本地预览，线上字体和网络条件会影响结果。

设计技能最终结果为 `GATE: OPEN 13 (rounds used up)`，未申请豁免。保留单屏研究入口与真实数据栏。以下列出全部开放项。

| 检查 | 数量 | 触发位置 |
| --- | ---: | --- |
| moment-none | 1 | 自绘的交互色散未采用技能内置的独立演示段 |
| hero-screen | 4 | 主内容框未占满整屏、统计栏同屏、光路链接容器和 SVG 超出文字框 |
| section-height | 1 | 统计栏高 126px，检测器要求一整屏 |
| one-section | 1 | 检测器把页尾计数视为同时可见的第二节 |
| container-edges | 5 | 主内容、统计栏、React 根容器、光路层、延伸至右边缘的 SVG |
| container | 1 | 使用局部 CSS Modules，未提供全局 .wrap |

标题按指定的「TriMap · 光谱」保留。文案检查将其当作一个词，并提示品类未写入标题，品类见副标题。另有光谱端点非齐列、留白、手机按钮和问题之间隔着棱镜、窄屏品牌链接高度 36px、拉丁展示字体回退、中文跳转链接识别和预览分享元数据提示。正式接线后复核字体、触控与分享预览。没有新造品牌、外部表单、虚构宣传数字或待替换照片。
