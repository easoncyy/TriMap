// 仅供类型检查与单元测试使用。演示字段组合，未注册到课程内容。
import type { ContentModule } from '../../src/content/contract.ts';
const review = '待作者复核';
export const example: ContentModule = {
  extensions: [
    {
      nodeId: 'task',
      extension: {
        nameZh: '桌面抓放',
        nameEn: 'Tabletop pick and place',
        aliases: ['抓放任务'],
        difficulty: '入门',
        minutes: 3,
        review,
        sections: [{ heading: '如何记录一次尝试', body: '分别记录目标识别、抓取和放置是否完成。' }],
        inputs: ['任务描述'],
        outputs: ['分阶段记录'],
        principle: '分阶段定义待测指标。',
        applications: ['观察记录'],
        limitations: ['没有测量数据，无法评估成功率。'],
        prerequisiteIds: ['vision'],
        nextIds: ['feedback'],
        referenceIds: ['ref-example-lerobot'],
        claimIds: ['claim-example'],
        experimentIds: ['exp-example'],
        questionIds: ['rq-example'],
        comparisonIds: ['cmp-example'],
        journeyIds: ['journey-example'],
      },
    },
  ],
  references: [
    {
      id: 'ref-example-lerobot',
      title: 'LeRobot',
      type: 'official',
      url: 'https://huggingface.co/docs/lerobot/',
      reading: '未核对',
    },
  ],
  claims: [
    {
      id: 'claim-example',
      type: '待验证假设',
      statement: '识别成功后仍可能抓取失败。',
      evidenceIds: [],
      review,
    },
  ],
  evidence: [
    {
      id: 'ev-example',
      type: '项目分析',
      detail: '测试用字段示例，不作为结论依据。',
      verification: '未验证',
      review,
    },
  ],
  experiments: [
    {
      id: 'exp-example',
      title: '分阶段记录示例',
      nodeIds: ['task'],
      protocol: '按阶段记录结果。',
      kind: 'simulation',
      state: 'planned',
      results: [],
      review,
    },
  ],
  questions: [
    {
      id: 'rq-example',
      question: '识别成功是否足以完成抓取？',
      nodeIds: ['task'],
      claimIds: ['claim-example'],
      review,
    },
  ],
  comparisons: [
    {
      id: 'cmp-example',
      title: '对照任务阶段',
      nodeIds: ['vision', 'task'],
      criteria: ['完成条件'],
      claimIds: [],
      review,
    },
  ],
  journeys: [
    {
      id: 'journey-example',
      title: '从识别到操作',
      steps: [
        { id: 'step-example-see', nodeId: 'vision', goal: '明确观察对象' },
        {
          id: 'step-example-act',
          nodeId: 'task',
          relationId: 'r1',
          experimentId: 'exp-example',
          goal: '定义任务完成条件',
        },
      ],
    },
  ],
  history: [],
};
