export const course = {
  id: 'g65',
  title: 'TriMap · 光谱',
  subtitle: '面向机器人操作的具身视觉智能',
  group: '浙江大学人工智能课程 G65',
  question: '为什么机器人看得见杯子，却依然可能抓不稳它？',
} as const;

export function courseIdentity(id: string, owner: string) {
  return id === course.id && owner === 'system'
    ? { course: { subtitle: course.subtitle, question: course.question } }
    : {};
}
