# 六个专项分支

基线分支为 `codex/trimap-v2-base`，下表各分支均从其 Phase 1 提交建立。每人只写自己一行，路径相对仓库根。测试文件名使用对应前缀，便于现有 npm test 发现。

| 负责人 | 本地分支 | 独占路径 | 交付接口 |
| --- | --- | --- | --- |
| 1 Domain Researcher | codex/trimap-v2-domain | src/content/domain/、tests/domain-*.test.ts | domain 节点、扩展、来源与关联 |
| 2 Ecosystem Researcher | codex/trimap-v2-ecosystem | src/content/ecosystem/、src/content/references/、tests/ecosystem-*.test.ts | ecology 节点与跨方向公共文献索引 |
| 3 Cognition Researcher | codex/trimap-v2-cognition | src/content/cognition/、src/content/revisions/、tests/cognition-*.test.ts | cognition 节点、问题、比较与真实研究历史 |
| 4 Experiment Engineer | codex/trimap-v2-experiments | src/content/experiments/、src/components/laboratory/、public/experiments/、tests/experiments-*.test.ts | 实验、结果、证据、LaboratoryProps |
| 5 Interaction Engineer | codex/trimap-v2-interaction | src/content/journeys/、src/components/knowledge/、src/components/journey/、src/components/research/、tests/interaction-*.test.ts | 路径与阅读交互，CourseContext、JourneyProps |
| 6 Visual Designer | codex/trimap-v2-visual | src/components/visual/、public/visual/、tests/visual-v2-*.test.ts | 视觉组件及局部样式，VisualProps |

## 接口约定

- 内容方向负责自己 lens 下的现有节点。不同目录都能在自己的 index.ts 导出 references、claims、evidence 等数组。单方向来源随模块提交，复用已有 ID。公共文献由 Agent 2 登记。跨图关系按 source 节点的 lens 归属。实验或路径通过 nodeIds 或 steps 引用知识，无须反向修改别人的扩展。
- 新增前查 baseline.json、现有标题与别名。在交付说明列出计划占用的 ID、依赖和跨图关系。需要另一分支新 ID 时，先交付定义方，使用包含该提交的集成基线再启用引用。不要放空节点、伪造关系或禁用校验绕过依赖。
- 组件从 [course-interfaces.ts](../../src/components/course-interfaces.ts) 取 props，入口在各目录 index.ts 或 index.tsx 导出。阅读、路径、实验分别使用 CourseContext、JourneyProps、LaboratoryProps，视觉组件使用 VisualProps。只读 graph，导航调用 onLocate 或 onStep。局部样式放同目录 CSS Modules。交付时注明导出名、建议挂载位置、空状态、移动端与减少动态行为。Supervisor 接线后再做全站验收。
- 可阅读并复用 ReadingPanel、optical/KnowledgeIndex、GraphCanvas、OpticalNodes、SpectralEdge、AtlasLibrary、UsageGuide，以及 lib 中 optics、folding、layout、exploration、graph-filter。保留关系镜独立选择与拖动、光路无文字、视图隔离及服务端鉴权。

## 共享文件

Supervisor 独占除表内路径以外的文件，包括 src/content 顶层、lib/model.ts、seed.ts、既有内容包、storage、auth、发布工具、src/app、Atlas.tsx、路由、旧画布与全局 CSS、cloudflare、锁文件、CI 及基线测试。需共享改动时，在交付说明附所需签名、调用位置、原因与测试，由 Supervisor 在集成分支处理。禁止专项分支同时改共享入口、修改原测试快照、重写其他分支或直接部署。保留本地数据与他人改动。

每个分支交付提交号、变更文件、实际测试、内容提醒、未验证项、作者复核事项与待接接口。涉及文献应给可定位的原始出处，涉及测量应给可复现记录和限制。只交付完成范围，不编造组员经历。
