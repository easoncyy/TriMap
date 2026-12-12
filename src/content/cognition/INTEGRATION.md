# 认知内容接入

由 Supervisor 在 src/content/registry.ts 聚合。独立分支的默认导出可直接运行。合入参考文献、实验与领域模块后，把默认导入改为具名导入，在 modules 数组之前绑定已登记的 ID。数组里的 cognition 和 revisions 均只放一次。

```ts
import baseDomain, { createDomainModule } from './domain/index'
import { createCognition } from './cognition/index'

const cognition = createCognition({
  nodes: baseDomain.nodes,
  references: references.references,
  experiments: experiments.experiments,
})
const domain = createDomainModule([...references.references, ...(cognition.references ?? [])])
```

上例替换原来的 domain 和 cognition 两个默认导入，沿用已导入的 references 与 experiments 模块。两者均须先合入。认知模块只读取目录，不回写其他专项的数据。

- 共 30 个认知节点。新增节点用 node-cognition-，新增关系用 rel-cognition-。旧 question 对应 Q02，infra-speed-question 只做分段计时，保留 r9、r10、r11、infra-rel-existing-q 等原边。comparison 和 experiment 读取 extension.sections，旧 body 为迁移兼容保留。
- 公共书目使用 ref-detr、ref-libero、ref-rt2、ref-droid、ref-openvla。缺少公共索引时，本模块以独立 ID 显示核对过的原始链接。合入后通过上述调用复用共享条目。node-domain-rgbd 和 node-domain-reinforcement-learning 存在时会接入对应比较。
- 实验按 exp-a、exp-b、exp-c 关联。四项模拟分析只绑定已完成的 result-a-motion-v1。独立分支没有实验目录，保留有日期和文件定位的观察，验证字段为未验证。实验 A 不含机械臂动力学。B、C 的正式结果进入目录后会展示条件和观测，作者复核支持、反驳或不确定后再更新判断、证据和日期。不要覆盖历史记录。
- 研究记录的完整字段由 src/content/revisions/index.ts 的 researchRecords 导出，history 是兼容严格契约的投影。没有写入用户版本快照。个人经历只在作者复核后增补。

合入后运行 npm run content:validate 和 npm test。也可在独立分支对另一份实际检出做只读联合验证，两个环境变量指向各分支仓库根目录。

```sh
TRIMAP_LAB_ROOT="$LAB_CHECKOUT" TRIMAP_REFERENCES_ROOT="$ECO_CHECKOUT" \
node --experimental-strip-types --test tests/cognition-*.test.ts
```

认知回归从 raw.csv 的 x、y 和 predictedX、predictedY 重算欧氏距离，不读取 error、within 或汇总统计。P95 采用排序后在 0.95 × (n − 1) 处线性插值。默认读取当前检出的 CSV。独立分支缺少该文件时，直接从 Git 提交 f545713 读取，不落盘。若浅克隆缺少该提交，需设置 TRIMAP_LAB_ROOT 指向含原始文件的实验室检出。显式指定的目录缺少文件时测试将失败。

实验室检出中可执行 `node src/content/experiments/run-a.mjs "$(mktemp -d)"`，核对 raw.csv 与 summary.json。按 seed 与 frame 连接两档 A3 记录，保留同一目标轨迹的相关性。20 毫米为原阈值，10 毫米为事后敏感性分析。
