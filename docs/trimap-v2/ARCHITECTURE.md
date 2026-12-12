# TriMap 2.0 架构与基线

## Phase 0 只读核对

2026-12-12，远端 HEAD 指向 main，[提交 52a4a32](https://github.com/easoncyy/TriMap/commit/52a4a329ae0ebf9852d7f90597f14fdd99871526) 与 [Pages 健康接口](https://trimap-spectrum-atlas.pages.dev/api/health) 报告的完整 SHA 一致，数据库探测为 ok。按 ID 深比较 [公开样例](https://trimap-spectrum-atlas.pages.dev/api/atlas?id=official) 和这次提交的 seed，61 个节点、94 条关系字段均一致。核对范围不含私有图谱、草稿、反馈及历史。原工作区在 feature/embodied-vision-content 的 7911e13，包含未提交改动，未用作发布基线。

升级前，GalaxyGateway 的三个链接只传 lens、focus。Atlas 读取本机存档后覆盖这两个字段，缺省 atlas 为 official。Worker 初始化将该行标记为「共享样例」「TriMap 示例」，前端又将 official 布尔值显示为共享样例。复制按钮只保留 atlas，切换图谱可能沿用旧焦点。这解释了线上评审入口的表现。旧测试覆盖内容快照、图布局、导航、探索存档、维护与发布，基线仓库没有独立的端到端浏览器测试命令。

## 页面和数据流

| 层 | 本地 | Cloudflare Pages |
| --- | --- | --- |
| 首页与地图 | Next App Router 的 src/app/page.tsx、map/page.tsx | cloudflare/entry.tsx 复用 GalaxyGateway、Atlas，build.mjs 输出两份 HTML |
| 请求 | src/app/api 下 atlas、atlases、session | cloudflare/worker.ts 分发给同名适配副本 |
| 存储 | src/lib/storage.ts，Node SQLite，BEGIN IMMEDIATE | cloudflare/storage.ts，D1 的 DB 绑定，原 state 条件更新与维护围栏 |
| 持久化 | 默认 data/atlas.sqlite，旧 store.json 只在 official 缺失时读取 | atlases 表各行独立保存 state JSON，settings 保存维护状态 |

Next 与 Pages 的首页均为 ObservatoryHome，原星群入口保留在 `/?gateway=classic`。正式评审入口是 `/map/?atlas=g65&lens=domain&focus=task`。作品身份在 src/lib/course.ts。G65 与 official 是两条 system 记录，只有固定 ID 和 system 同时匹配才带 meta.course。两端初始化都只补缺，图谱空间优先展示 G65。个人复制沿用原权限策略，去掉草稿、反馈、版本及课程身份。通用 API 缺省 ID 保持 official，前端始终显式请求所选 ID。数据库无新增列，无需清库或批量改署名。

根地址带地图参数时，Next 转到 /map/，Pages 直接挂载 Atlas。src/lib/map-link.ts 在获得有权访问的图数据后校验参数。未指定 atlas 进入 g65，显式 official 和个人 ID 保持原意。lens 取 domain、ecology、cognition，未传时可从 focus 推断。无效 root 回退到本图存档光源或首节点。色散焦点须属于当前图，折射允许跨图。无效关系忽略。地址栏与复制链接使用同一序列化函数，保留 atlas、lens、focus、root、mode、edge、all、journey、step 和 study。study 可打开 journeys、search、compare、research 或 lab。切换图谱清除上一图的路径上下文。布局、折叠、镜子预览、搜索文字、凭据与私人存档不随链接传播。链接不授予权限。

## 聚合与编辑

1. src/lib/seed.ts 继续提供旧样例。src/content/registry.ts 静态导入七个目录的 index.ts，aggregate.ts 克隆 seed，合并新增节点、关系及研究目录，再按 ID 挂载扩展。旧样例不接收扩展。
2. G65 首次写入 courseSeed。后续编辑读取数据库，绝不在 GET 时用仓库内容改写已有 state。更新代码不会自动更新已有记录。已有数据库的接入见 [集成流程](INTEGRATION.md)。
3. 草稿及版本保留完整 Graph。publication.ts 是两端共用的保存、发布与恢复函数。权限检查由各端请求处理器和存储层负责。普通访客只读已发布研究目录，历史 API 仅返回摘要，导出不能替代数据库备份。
4. 课程图谱没有新增隐式可写入口。个人探索保存在按 atlas 分区的浏览器键中。镜子重定向仍需明确保存草稿、审核发布。Atlas 通过 useCourseInteractions 挂载学习路线、阅读与研究面板。只有 G65 获得 ObservatoryFrame、实验操作与 CourseArchive。论文、时间轴与关系来源由 getEcosystemNavigation 按当前图版本投影，不改写持久化记录。
