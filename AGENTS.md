<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# TriMap 2.0 · G65

在并行分支中先读 `docs/trimap-v2/AGENT_OWNERSHIP.md`、`CONTENT_CONTRACT.md`、`ARCHITECTURE.md`、`INTEGRATION.md`（均在同一目录）。按表中范围提交，公共入口、注册、契约、迁移和最终集成由 Supervisor 管理。保留工作区已有改动。不要合并 main、部署或操作生产库。

保留原始来源及证据定位，区分文献、推导、分析、模拟、实测和待验证假设。禁止虚构论文、作者、实验、讨论、阅读或研究经历。AI 辅助分析须标记「待作者复核」。没有依据不得提高核实等级。中文 Markdown 中加粗标记与相邻文字之间留空格。

# 项目交接说明

## 目标与现状

TriMap「光谱」是面向具身视觉知识的本地三维度图谱原型。先读 README.md 了解启动、权限、数据、交互及当前限制。领域、生态、认知是共享知识结构的不同视角；演示知识需要核实，不应包装成已验证的研究结论。

## 代码入口

- `src/components/Atlas.tsx`：主界面状态、探索和维护交互；`GraphCanvas.tsx` 负责画布，`OpticalNodes.tsx` 和 `SpectralEdge.tsx` 负责视觉对象与光路。
- `src/lib/model.ts`：节点、关系与校验；`optics.ts`：视角和光路；`layout.ts`：自动布局；`storage.ts`：SQLite、迁移和事务；`auth.ts`：权限；`diff.ts`：版本差异；`seed.ts`：样例。
- `src/app/api/`：图谱内容、图谱空间和会话接口；`src/app/globals.css`：主题与响应式样式；`tests/`：单元和接口集成测试。

## 不可破坏的产品语义

- 每个知识节点是棱镜，每条可见知识关系对应一面可选中、可拖动并展示关系详情的镜子；光线只负责展示知识流，不把关系文字重新放回光线上。
- 默认色散呈现同图关系；折射围绕选中节点展示跨图关系和可达的光源上游路径。不凭空制造不存在的关联。
- 拖动关系镜不能连带移动知识棱镜；保留互斥选择和精确拖动。自动布局要考虑节点、镜子的间距与偏折效果，允许手动微调，不承诺任意复杂图零交叉。
- 个人探索、镜子目标预览和浏览器布局不能静默修改正式关系。修改知识要遵循权限检查、草稿、审核发布和版本记录。
- 用户角色为访客和维护者。访客可反馈，并可管理自己创建的图谱；维护者有管理权限。不要仅依靠前端隐藏控件实施权限控制。
- 艺术表达延续深色留白、精细几何与克制光谱；视觉升级不能牺牲文字可读性、探索路径或减少动态效果的支持。

## 数据与隐私

- `data/atlas.sqlite` 和旧版 `data/store.json` 是用户本地数据，修改迁移或存储时保留兼容和事务语义。不要为测试清空、覆盖或提交真实数据；测试应使用独立临时数据库。
- 不要把真实姓名、邮箱、个人资料、密钥、Cookie、`.env.local` 或数据库写入示例、文档、日志和提交。使用中性虚构示例；提交前检查差异和 Git 作者配置。不要擅自改写仓库历史或强制推送。
- 访客归属依赖签名 Cookie，跨浏览器或清除 Cookie 后不能假定身份可恢复。图谱公开范围仅限当前服务实例；部署到公网需要另行完善安全和运维。

## 工作与验证

- 保留用户已有的未提交更改，先检查工作区；变更前阅读相关代码及适用的 Next.js 本地文档。
- 按改动运行适当检查：`npm run typecheck`、`npm test`、`npm run build`；接口或权限改动还应在构建后运行 `npm run test:integration`。集成测试使用 3101 端口和临时数据库。
- 开发服务运行时可通过 `ATLAS_BUILD_DIR=.next-verify` 隔离生产构建目录；使用 PowerShell 时设置 `$env:ATLAS_BUILD_DIR='.next-verify'`。
- 图谱交互或视觉变更应在浏览器中检查节点拖动、关系镜拖动与选中、色散／折射、自动布局及不同屏幕尺寸；记录未能验证的部分。
- 如需提交，核查差异是否包含本地数据或个人信息；根据用户要求决定是否推送或部署。
- 用户面向的中文 Markdown 中，加粗标记外与相邻文字之间留空格；不需要强调时优先使用普通文本。

## 当前交接重点

- 自动布局使用光源周围的环形层级；初始化仅补齐没有个人位置的节点。切换地图时不要清空用户拖动坐标和折射布局。
- 标签必须固定绑定所属棱镜或关系镜；不要重新启用屏幕全局标签位移。`label-placement.ts` 的线段碰撞工具由自动布局使用，布局应优先避让固定标签区域。
- 标签缩放补偿上限为 4 倍，最多两行；完整标题在详情查看。宁可保留局部拥挤也不能让标签脱离物体。系统光路演示已停用，迁移仅删除指定 system 样例，不影响个人复制。
- 材质来源在 `public/materials/README.md`；当前只有颜色纹理用于桌面，其他 PBR 贴图作为后续资源保留。现有 SVG/CSS 材质尚未达到用户要求的拟物艺术效果。
- 最近类型检查和 25 项单元测试通过；最新文字避让仍缺浏览器视觉验收。继续工作优先检查自动布局后、缩放后及拖动中的遮挡和交互，不将数学碰撞检查当作完整 UI 验收。

本次文档整理时尝试重新构建，生产构建目录遇到 Windows `EPERM` 文件权限错误，未完成本轮构建验证；后续应在可写且未被占用的输出目录重新检查。

## Cloudflare Pages 适配

cloudflare/ 是独立构建和部署入口，详见其中 README.md。使用固定 Wrangler 4.92.0；勿无意让新版本自动迁移根项目。Pages API 是适配副本，原 API 改动要同步检查。密钥只存 Pages secrets，禁止写入源码。原根项目类型检查排除 cloudflare；其打包由 esbuild 执行。线上已验证访客图谱、草稿发布、反馈和私有隔离；视觉及大陆直连尚未验收。

## 两层折叠与 Infra 内容

`src/lib/folding.ts` 是默认两跳、显式展开／收起和边界镜逻辑；不要让折叠写入知识关系。折叠状态随浏览器探索存档保存，按图谱和视角起点隔离。前沿镜只有真实关系的入射光，展开才呈现目标；多人共享节点按可达路径保留。

`src/lib/infra-content.ts` 提供 Infra 学习卡片及跨图关系，新增 seed 内容仍需显式执行 D1 内容同步。标签始终固定在物体附近，概览缩放最多四倍字号补偿，短标签两行显示，完整内容在详情。不要恢复全局标签位移。

本轮验证：31 项核心测试、3 项 Cloudflare 测试、类型检查、Next.js/Pages 构建及本地维护集成测试通过。本地浏览器验证了 Infra 入口、关系镜逐步展开/收起、刷新恢复和固定标签。旧的标签避让未验收说明属于历史状态。

布局当前版本为 2：`primaryTree` 与双侧分支带替代环形；默认仅主路径，额外边在「全部关系」或选中对应关系时出现。折叠镜使用 `routeFrontiers` 外侧分栏，不再用 190px 小扇形。镜面文字按需显示并高亮对应光路。

浏览器旧坐标没有手动来源，升级先备份完整旧探索再重新布局；提供恢复按钮。新拖动通过 manualPositions/mirror.manual 标记持久化；不要把自动坐标伪装成手动。布局升级不能丢弃旧镜面的目标预览。局部视觉验收：13 个标题无相互重叠，主路径切换保留节点，折叠展开可用。

## 星图视觉集成交接

- 视觉样式在 `src/app/optical.css`，字体角色在 `src/app/typography.css`；Next 与 Pages 必须同时加载三份 `public/optical/type/` 字体入口。规范及验证见 `docs/design/visual-integration.md` 和 `docs/design/typography.md`。
- 图谱普通标签使用 IBM Plex Sans SC，选中展开标签和探索控件使用金字社统方体；不要用全局字体覆盖破坏角色。标签屏幕字号按缩放连续变化，限制在角色字号的 80%–100%；更新时必须同步移动阶段和静止阶段。
- 当前画布使用有界屏幕坐标避让与引导线，密集概览会隐藏可选标签，保留选中、缩放和列表访问。生态视角的底部节点应尝试上方标签位置。旧版三倍补偿描述不再适用于这个入口。
- 星云与光标使用合成图层，棱镜使用共享 WebGL 画布；拖动和缩放由 React Flow 负责。不要在指针移动时触发 React 全图更新，也不要恢复逐帧全画布昂贵滤镜。
