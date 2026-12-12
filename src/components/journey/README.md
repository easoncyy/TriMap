# 学习交互接入

本分支遵循 [专项边界](../../../docs/trimap-v2/AGENT_OWNERSHIP.md)，不提交对共享 Atlas、路由、画布、存储或全局样式的修改。预览脚本在系统临时目录复制本地应用、安装好的依赖和公开资源，给真实 Atlas 接线，单独初始化 SQLite。退出预览时移除临时副本。脚本匹配 Phase 1 的 Atlas 源码，正式合入请在集成分支按接口接线。

## 本地预览

在本分支完成 npm ci 后运行以下命令。可选参数 --with-research 从本地 codex/trimap-v2-cognition 与 codex/trimap-v2-experiments 已提交版本读取目录。缺少这两个分支时省略该参数即可独立查看路线、搜索与阅读。

```sh
node --experimental-strip-types tests/interaction-preview.test.ts --preview --with-research
```

| 首页或工具入口 | 预览 |
| --- | --- |
| 知识地图 | [桌面抓放](http://127.0.0.1:3215/map/?atlas=g65&lens=domain&focus=task) |
| 学习路线 | [五条路线](http://127.0.0.1:3215/map/?atlas=g65&study=journeys) |
| 从一个杯子开始 | [第一站](http://127.0.0.1:3215/map/?atlas=g65&journey=journey-cup&step=1) |
| 实验室 | [实验与相关知识](http://127.0.0.1:3215/map/?atlas=g65&study=lab) |
| 研究中心 | [研究问题与时间轴](http://127.0.0.1:3215/map/?atlas=g65&study=research) |
| 对比与搜索 | [比较](http://127.0.0.1:3215/map/?atlas=g65&study=compare) · [搜索](http://127.0.0.1:3215/map/?atlas=g65&study=search) |

路线 ID 为 journey-cup、journey-pixels、journey-action、journey-speed、journey-failure，兼容省略 journey- 前缀。step 支持从 1 开始的站号或 step-* ID。站数加一表示总结。只用目录中有效路线和可连通的指定关系。阅读顺序可逆向，保留关系原始方向。内置引导语和总结待作者复核。实验入口依实际节点、实验 ID 与反向索引解析。

## Supervisor 接线

[可执行示例](../../../tests/interaction-preview.test.ts) 的 previewAtlas 展示接线位置。访问者只读取当前有权限的 graph。切换图谱时调用 resetStudy()，清除返回快照。保留现有主入口 /map/、mapLink、草稿、反馈与历史操作。

1. 在 Atlas 的图数据和选择状态之后、currentLink 写地址栏之前，调用 [useCourseInteractions](index.tsx)。按 CourseOptions 传入 JourneyProps、atlasId、versions、blocked、notify、onRelation、onEnter、onExit。数据未就绪时传 graph=null。实验分支合入后传 Laboratory 组件。没有实验组件时仍可浏览登记的协议、状态、结果与产物。
2. 顶栏渲染 controls，workspace 前渲染 tools。dialog 打开时作为现有 ReadingPanel 的 overlayOpen 条件，暂停上层焦点陷阱。将 readerProps、onLocate 和 CourseContext 传给 [KnowledgeCard](../knowledge/index.tsx)，替换原正文和来源，保留同图、跨图、编辑、反馈与历史按钮。手机沿用 ReadingPanel 的摘要、全屏、滚动缓存和返回操作。
3. 首次进入路线时，onEnter 保存当前 ExplorationState、相机、过滤、折叠、足迹、选择、面板与镜子预览，暂停自由探索自动写入。onStep(journeyId, stepId) 从 graph.research.journeys 取真实站点，用 navigate(nodeId, relationId) 切图并定位。onExit 恢复快照并通过 reveal.restore 恢复相机。进度和最近 12 项访问按图谱分区存入本机，拒绝存储时保留会话内状态。刷新后可从链接进入当前站，临时相机快照只在原页面内有效。
4. spotlight 提供 nodes、edges 两个集合与 nodeClass、edgeClass。激活时展示当前投影，保留路径涉及的次要边，把类名附加到 React Flow 对象。onLocate 与 onRelation 应解析到真实节点或关系镜。研究记录按明确节点 ID 定位，旧版本摘要仅匹配唯一名称。共同前置与独有依赖仅读 prerequisiteIds。普通共同邻居分开显示。
5. 现有契约没有独立公式、表格或关系条件字段。使用 sections 的 heading 和 body 展示公式及竖线分列表格，media 展示插图。关系读取 reason、claimIds 和证据索引，支持额外只读字段，节点局限单独标注。未提供的结论不补写，时间轴保留原始 reflection 与问题卡中尚未解决的内容。

## Agent 6

保留 data-study-entry、data-study-view、data-study-result、data-journey、data-step、data-reading-section、data-compare、data-research-record 和 data-added。状态包含 session 的 id 与零基 index、pair 双槽、recent、progress、dialog 与 spotlight。样式在 [study.module.css](../research/study.module.css)，沿用 --atlas-* 与 --lens。没有新增定时动效。

## 复测

npm run content:validate、npm run content:links、npm run typecheck、npm test 和 npm run build 可直接运行。浏览器测试单独启动，在上述隔离预览就绪后执行。PLAYWRIGHT_MODULE_PATH 指向已安装的 playwright/index.mjs。可选 STUDY_BROWSER 指定 Chromium 可执行文件，STUDY_SHOTS 指向现有截图目录。

```sh
TRIMAP_STUDY_BROWSER=1 node --experimental-strip-types --test tests/interaction-browser.test.ts
```

浏览器回归使用独立上下文。示例扩展、时间轴和空图谱仅通过浏览器请求拦截注入，不会写入数据库。带研究模块时还逐组核对精选比较与实验组件。未替代正式集成后的 Pages、真机或读屏验收。
