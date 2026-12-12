# 内容契约

可执行类型与运行时规则见 [contract.ts](../../src/content/contract.ts)，从 `@/lib/model` 使用 type-only 导入。旧节点的 title、kind、lens、summary、body、sources、status、x、y 和 id 继续必填。保留原文和原状态，不可根据是否有 URL 将 status 改为已核实。Graph 在 nodes 和 relations 之外可含 research。旧 Store、Revision、草稿和导出没有扩展也可读。

## 登记示例

[完整可运行示例](example.ts) 由 tests/content-v2.test.ts 聚合校验，包含引用、假设、证据、待执行实验、比较与两步路径。示例不注册进作品，未产生实验结果或研究历史。实际接入时在独占目录的 index.ts 默认导出一个 ContentModule，可从同目录其他文件导入数据。以下是最小模块。

```ts
import type {ContentModule} from '../contract.ts';

export default {
  extensions: [{
    nodeId: 'task',
    extension: {
      nameZh: '桌面抓放', nameEn: 'Tabletop pick and place',
      review: '待作者复核', difficulty: '入门', minutes: 3,
      sections: [{heading: '任务边界', body: '分别记录识别、抓取和放置三个阶段。'}],
      limitations: ['没有实测数据，不能据此推断成功率。'],
      nextIds: ['feedback']
    }
  }]
} satisfies ContentModule;
```

旧节点只登记一次 extensions，禁止重新添加同 ID 节点。新增节点用 nodes，新增边用 relations，保持真实方向和 reason。所有目录都能直接导出研究数组，跨目录只通过 ID 连接，避免互相 import。组件优先按 section 渲染，缺失时回退 body 和 sources。展示旧 status 时不得冒充研究验证级别。

## 字段与标识

所有新 ID 用小写 ASCII、数字和单连字符，按语义命名，发布后不随标题或排序改变。[基线清单](../../src/content/baseline.json) 固定原 61 个节点与 94 条关系的 ID 和端点。新增前查标题、英文名、别名和已有概念，能补充就不新建。重复 ID 阻塞，同名提醒由负责人裁定。旧 UUID 和原 ID 不重命名。

| 类型及入口 | 前缀 | 内容 |
| --- | --- | --- |
| KnowledgeNode、Relation | node-domain-、node-ecosystem-、node-cognition-、rel- | 生态目录叫 ecosystem，运行时仍写 lens 为 ecology。关系可带 claimIds |
| KnowledgeExtension、KnowledgeSection | 依附节点 | nameZh、nameEn、aliases、difficulty、minutes、sections、inputs、outputs、principle、applications、limitations、media、review。段落有 heading、body，可带 referenceIds 和 media |
| Reference / references | ref- | title、url、type、reading，可选 authors、year、doi。优先原论文和官方链接 |
| Claim / claims | claim- | statement、type、evidenceIds、review。区分文献结论、本组分析和待验证假设 |
| Evidence / evidence | ev- | type、detail、verification、review。文献必填 referenceIds 和 locator，运行类验证需 resultId |
| Experiment / experiments | exp- | title、nodeIds、protocol、kind、state、results、review。kind 为 code、simulation 或 device |
| ExperimentResult / results | result- | recordedAt、conditions、observation、artifacts、review。只记录实际结果，至少一项可复查资源 |
| ResearchQuestion / questions | rq- | question、nodeIds、claimIds、review |
| Comparison / comparisons | cmp- | title、至少两个 nodeIds、criteria、claimIds、review |
| LearningJourney / journeys、JourneyStep / steps | journey-、step- | title 与有序 steps，每步有 nodeId、goal，可指定 experimentId、连接上一步的 relationId |
| ResearchRevision / history | rev- | date、nodeIds、reason、evidenceIds、reflection、next、review。仅记录实际研究变化，系统 Revision 另存编辑快照 |

扩展用 prerequisiteIds、nextIds 指向节点，referenceIds、claimIds、experimentIds、questionIds、comparisonIds、journeyIds、revisionIds 连接对应数组。日期使用 YYYY-MM-DD。媒体须具备 type、src、alt、credit，类型可选 image、chart、audio、video、data。使用可公开的 HTTP(S) 原始链接或 public 下根相对路径。不得包含私人记录、原始密钥或未授权素材。

## 审核与证据

- 编辑生命周期由 Store.draft、发布操作和 revisions 表示。作者复核由 review 单独表示。AI 辅助分析统一写「待作者复核」，作者确认后才能改为「作者已复核」。
- Reference.reading 逐条填写「未核对」「来源已核对」「摘要已阅读」「全文已阅读」。网络可达性不代表已阅读。
- Evidence.verification 单独写「未验证」「代码已运行」「模拟已验证」「真实设备已验证」。后三种分别需要代码运行、模拟实验、真实测量及匹配种类的 ExperimentResult。planned 不能附结果，completed 必须有结果。文献结论至少关联一条带来源定位的文献证据。
- 校验器只能检查结构与关联。论文结论、实验真实性、引用定位、研究经历、署名、版权及审读程度必须由作者确认。不生成虚构结果来提高覆盖率。
