# TriMap 2.0 并行开发与集成验收

先读 [架构](ARCHITECTURE.md)、[契约](CONTENT_CONTRACT.md)、[分工表](AGENT_OWNERSHIP.md) 和根 AGENTS.md。六个专项从本地基础版本 d0320c1 分叉，最终成果集中在 `codex/trimap-v2-integration` 和 [草稿 PR #17](https://github.com/easoncyy/TriMap/pull/17)。不要从旧功能分支或带有未提交内容的目录开始开发。

## 集成版复测

新建临时数据库首次读取 G65 应返回 119 个节点、283 条关系、103 条来源和 5 条路线。显式请求 official 仍返回原 61 个节点。已有实例不会自动覆盖同名图谱，按下文迁移流程比对并审核。课程副本已修正旧 ROS 教程地址，原始样例保留。7 条旧正文提醒仍需作者复核，研究问题见 [认知专项清单](AUTHOR_REVIEW.md)。

[浏览器回归](../../tests/interaction-browser.test.ts) 支持 Next 和本地 Pages。先按下方命令构建，使用临时数据目录启动服务，在第二个终端设置 PLAYWRIGHT_MODULE_PATH 为本机安装的 playwright/index.mjs 绝对路径。可通过 STUDY_BROWSER 指定 Chromium 路径。

```sh
preview="$(mktemp -d)"
ATLAS_DB_FILE="$preview/test.sqlite" ATLAS_DATA_FILE="$preview/missing.json" npm run start -- --port 3138

# 第二个终端
TRIMAP_STUDY_ORIGIN=http://127.0.0.1:3138 TRIMAP_STUDY_BROWSER=1 node --experimental-strip-types --test tests/interaction-browser.test.ts
```

Pages 复测使用 cloudflare 目录内固定 Wrangler 和独立的临时 --persist-to 路径。仅对本地 DB 执行 d1 migrations apply DB --local，在 pages dev 中指定同一路径和本地测试用 VISITOR_SECRET。模拟器使用兼容日期 2026-05-22。先运行 smoke.mjs 检查构建提交及访客权限，再将上述 TRIMAP_STUDY_ORIGIN 改为本地 Pages 地址。正式部署和远端 D1 写入另行验收。

## Phase 1 每位 Agent 启动

在同一个仓库内为自己已建的分支挂一个独立 worktree。本例为 Agent 1，其余人把 domain 改成 ecosystem、cognition、experiments、interaction 或 visual。不要在同一 checkout 轮流切分支。若工具已为该分支分配独立 checkout，直接进入该目录。Codex 桌面创建后将路径关联到对应会话。

```sh
role=domain
dest="$HOME/.codex/worktrees/trimap-v2-$role/TriMap"
git worktree add "$dest" "codex/trimap-v2-$role"
cd "$dest"
git status -sb
npm ci
npm run content:validate
npm run typecheck
npm test
```

需要 Node.js 24 或更新版本。开发预览可在各自 worktree 中用以下命令。按分工依次使用 3211 至 3216。既有数据库不会自动刷新仓库内容，新的临时目录可复测首次初始化。

```sh
preview="$(mktemp -d)"
ATLAS_DB_FILE="$preview/atlas.sqlite" npm run dev -- --port 3211
```

打开 `http://127.0.0.1:3211/map/?atlas=g65&lens=domain&focus=task`。独立组件需按分工表导出，尚未挂载的组件不会自动出现在 Atlas。内容模块必须从自己目录 index.ts 默认导出，新增散文件不会自动扫描。提交前用 `git diff --check`、`git status -sb` 和 `git diff --cached --stat` 复核边界。

## 验证与合入顺序

| 命令 | 目的 |
| --- | --- |
| npm run content:validate | 聚合、基线 ID/端点、缺失关联、研究状态、迁移幂等与旧字段保留。已接入 PR 验证 |
| npm run content:report | 完整错误和提醒、研究目录统计。要得到纯 JSON 用 npm run --silent content:report |
| npm run content:coverage | 来源和分段覆盖率。分母为全部节点，分子按节点去重。来源包括旧 HTTP(S) 链接、直接引用、段落引用与论断关联的引用 |
| npm run content:links | 检查图内引用、URL 格式、public 文件，默认离线 |
| npm run content:links -- --online | 对公开来源做并发受限 HEAD 探测。HTTP 异常或超时需手工确认，不能推断是否读过论文 |

结构错误、重复 ID、失效关系或引用、路径目标缺失、实验与证据不匹配、基线回退会非零退出。孤立、同名、占位、核心节点缺段等为提醒。初始核心集合见 check.ts 的 coreIds，包含旧版 11 个入口。Phase 1 有 18 项提醒（11 个结构、7 个正文），51/61 节点有来源，0/61 有新版分段。另有一条 [ROS 旧教程](https://docs.ros.org/en/rolling/Tutorials/Demos/Real-Time-Programming.html) 在核对时 HEAD 与 GET 均为 404，涉及多个节点。Agent 2 协调核对官方替代来源并交 Supervisor 审核，禁止修改基线快照来消除提醒。

Supervisor 在独立集成分支上逐个检查 `git diff --name-only codex/trimap-v2-base...<分支>`，优先公共来源、三个知识模块，再合实验、路径与视觉，跨分支依赖按实际拓扑调整。每个合入点重跑内容验证和类型检查。最终统一挂载组件，复核旧行为和权限，再在独立检出运行以下命令。

```sh
npm ci
npm --prefix cloudflare ci
npm run content:validate
npm run content:report
npm run content:coverage
npm run content:links
npm run typecheck
npm test
npm --prefix cloudflare test
npm run build
npm run test:integration
npm --prefix cloudflare run build
```

集成测试独占 3101 和临时 SQLite，串行执行。Cloudflare 测试含 Worker 与内存 SQLite 适配测试，真实 D1 仍需在获授权的隔离环境单独验收。Pages 使用固定 Wrangler 4.92.0。浏览器至少检查首页三入口、无 atlas 旧评审地址、显式 official、个人图谱、移动端复制、跨标签回放、拖动棱镜与关系镜、色散/折射、自动布局、键盘和减少动态。不得以单测替代浏览器验收。

## 已有数据安全升级

1. 全程先在隔离副本演练。SQLite 停写后备份整个 data 目录。D1 由获授权的运维方先维护围栏、备份、恢复演练、核对所有图谱。页面 JSON 导出只有权限内数据和版本摘要，不能用它还原整库。新版本首次初始化仅补缺 g65，保留 official 和个人行。不对生产运行旧的 sync-content 或 release-content 脚本，它们针对 official 及历史批准集。
2. 已有 G65 时先核验 system 身份、发布快照及是否有草稿。用维护者导出的 G65 JSON 生成离线候选，路径放在仓库外。旧版图数据可交给 migration.ts 的 prepareDraft 做内存试算，CLI 为避免写错目标只接受带课程身份的维护者导出。
   ```sh
   npm run content:prepare -- "$private/g65-export.json" "$private/g65-draft.json"
   ```
   此命令不访问数据库，不发送请求，不覆盖已有文件。仅补缺节点、关系、目录记录和扩展。保留同 ID 节点旧正文、来源、状态和布局。标题或视角、关系、目录或扩展冲突及已有草稿均停止。同 ID 正文更新另走人工差异审核。
3. 比较候选与导出，确认无意外删除、无重复概念及未经核对的研究结论。授权后由 Supervisor 确认最新版本仍与导出一致，再将候选作为 action=draft 提交给同源 `/api/atlas?id=g65`。Pages 需携带导出时的 x-atlas-content-version，冲突时重读重做。SQLite 保持单写者。不要把凭据放进代码、日志或提交。普通接口受维护围栏限制，需在受控恢复写入后走草稿审核。检查接口请求大小和包含历史的 state 容量。
4. 审核后带明确 reason 发布。检查匿名与维护者视图、反馈、历史、其他图谱未变。回退先 restore 旧版本为草稿，再复查并发布。回滚代码不会自动回滚内容。生产发布需单独安排，本阶段不执行。发布后可用 `npm --prefix cloudflare run smoke -- <站点地址> <完整提交号>` 核对版本、数据库、两张系统图谱和匿名权限。

## Phase 1 本地验证记录

在隔离 worktree 通过类型检查、92 项根测试、6 项 Pages 测试、Next 与 Pages 构建、临时库集成以及内容命令。用测试数据生成了仅含图和目录的草稿候选。Chromium 在 320、390、768、820、1024、1440 宽度检查了首页和作品栏，未出现横向溢出。实测三入口、显式 official、键盘进入、模拟触屏复制、减少动态模式、拖动、自动布局、色散与折射、桌面复制及新标签页回放。拖动关系镜前后棱镜 transform 与本地坐标一致。

未验收生产部署、真实 D1 新版写入或真机浏览器。design-taste-frontend 的布局脚本在读取 sections 时异常，未取得自动布局验收结果。首页性能脚本两档均报告 15 个字体文件约 556.5 KiB，文件数与体积共 4 项未达标，另有样式大小及手机背景图提醒。浏览器请求 favicon.ico 返回 404。由视觉方向在后续阶段评估，现有字体角色与资产保持不变。
