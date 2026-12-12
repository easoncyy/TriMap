# Domain 模块接入

基于 `d0320c1`。默认导出供独立分支直接聚合，39 个既有领域节点只登记扩展，11 个新节点同时登记节点与扩展。旧版 `body`、审核状态及关系原样保留。阅读器需要展示 `extension` 的原理、输入输出、应用、分段、局限、引用和关联问题。单独渲染旧正文仍会看到旧入口文案。

## 公共来源

`sources.ts` 的 `shared` 只定位公共条目，不重复登记论文。独立分支把未合入的共享来源以原文链接呈现。生态与认知模块就绪后，Supervisor 在 `src/content/registry.ts` 中按下面的依赖顺序组装领域和认知模块，替换这两项原有的默认导入。保留公共来源、生态、实验、路径及认知修订模块。

```ts
import baseDomain, { createDomainModule } from './domain/index';
import { createCognition } from './cognition/index';

const cognition = createCognition({
  nodes: baseDomain.nodes,
  references: references.references,
  experiments: experiments.experiments,
});

const domain = createDomainModule([
  ...(references.references ?? []),
  ...(cognition.references ?? []),
]);
```

不要同时登记默认导出与工厂结果。合入时检查 `shared` 的 19 个 ID 均出现在公共或认知引用表，且均出现在领域扩展的 `referenceIds`。先绑定再生成正式草稿，避免临时链接与正式扩展发生同 ID 内容冲突。旧 ROS 教程的失效链接归共享内容维护，新卡使用 ROS 2 实时设计文档。

## ID 与数据

- 新节点前缀为 `node-domain-`，后缀为 `embodied-intelligence`、`visual-encoder`、`semantic-segmentation`、`rgbd`、`camera-calibration`、`frame-transform`、`motion-planning`、`reinforcement-learning`、`vlm`、`action-chunking`、`world-model`。
- `relations.ts` 导出 58 条领域内关系和 5 条跨图关系，ID 前缀为 `rel-domain-`。跨图端点为坐标变换 → `comparison`、动作分块 → `libero`、异步推理 → `infra-batch-question`、示教数据覆盖 → `app-evaluation`、运动规划 → `experiment`。
- 专属来源、论断、证据、研究问题分别以 `ref-domain-`、`claim-domain-`、`ev-domain-`、`rq-domain-` 开头。数值算例为理论推导。作者需复核工位设定、终态判据、重试和接管条件及方法适用范围。
- `diagrams` 导出抓放判断、反投影与坐标变换、异步队列三组步骤和有向边。对应分段同时提供三列表格。未登记实验结果。
- 可运行 `node --experimental-strip-types --test tests/domain-content.test.ts` 及 `npm run content:validate`。
