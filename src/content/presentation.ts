import type { Graph, KnowledgeNode } from '../lib/model';

// Keep editorial workflow fields intact. Only clean prose in the published course copy.
function prose(value: string) {
  return value.replace(/教学分析，待作者复核。/g, '')
    .replace(/（待作者复核）/g, '')
    .replace(/AI 辅助(研究)?分析，待作者复核。/g, 'AI 辅助分析。')
    .replace(/[，、]?待作者复核/g, '').trim();
}

export function presentationGraph<T extends Graph>(graph: T): T {
  if (!graph.research || graph.nodes.some(n => n.id.includes('-reading-star-'))) return graph;
  const copy = structuredClone(graph);
  const catalog = copy.research!;
  function clean(value: unknown) {
    if (!value || typeof value !== 'object') return;
    for (const [key, item] of Object.entries(value)) {
      if (typeof item === 'string' && key !== 'review' && item.includes('待作者复核'))
        (value as Record<string,string>)[key] = prose(item);
      else if (typeof item === 'object') clean(item);
    }
  }
  clean(copy.nodes);
  clean(copy.relations);
  clean(catalog);
  const original = [...copy.nodes];
  const task = original.find(n => n.id === 'task');
  if (task?.body.includes('框架样例')) task.body = '把红杯放到托盘时，识别正确只是第一步。试提后要确认杯子跟随夹爪运动，松手后还要确认杯子直立且留在托盘里。只看抓取前的照片，无法区分滑落与放置成功。';
  for (const n of original) {
    if (!n.sources.length) n.sources = catalog.references.filter(r => n.extension?.referenceIds?.includes(r.id)).map(r => r.url);
  }
  for (const n of original) {
    if ((n.id === 'experiment' || n.id === 'comparison') && !n.sources.length)
      n.sources = ['/experiments/a/summary.json', '/experiments/a/raw.csv'];
  }
  for (const [i, ref] of catalog.references.entries()) {
    const owners = original.filter(n => n.extension?.referenceIds?.includes(ref.id));
    if (!owners.length) continue;
    const main = owners.find(n => n.extension?.sections?.some(s => s.referenceIds?.includes(ref.id))) ?? owners[0];
    const sections = main.extension?.sections ?? [];
    const excerpt = sections.find(s => s.referenceIds?.includes(ref.id) && s.body.length > 35)?.body;
    const evidence = catalog.evidence.find(e => e.referenceIds?.includes(ref.id) && e.detail.length > 30);
    const context = evidence?.detail || excerpt || sections.find(s => s.body.length > 45)?.body || main.body;
    const star: KnowledgeNode = {
      id: 'node-' + (main.lens === 'ecology' ? 'ecosystem' : main.lens) + '-reading-star-' + ref.id, title: ref.title, lens: main.lens,
      kind: ({paper:'论文', official:'官方资料', code:'代码', dataset:'数据集'} as Record<string,string>)[ref.type] || '资料',
      summary: main.title + ' · ' + main.summary,
      body: [ref.authors?.join('、'), evidence?.locator, '阅读线索：' + context,
        '图谱索引：' + owners.map(n => n.title).join('、')].filter(Boolean).join('\n\n'),
      sources: [ref.url], status: '待核实', x: (i % 12) * 350, y: 3500 + Math.floor(i / 12) * 260,
    };
    copy.nodes.push(star);
    for (const owner of owners) copy.relations.push({
      id: 'rel-' + star.id + '-' + owner.id, source: owner.id, target: star.id,
      label: '查阅出处', reason: '《' + ref.title + '》是「' + owner.title + '」的引用来源。',
    });
  }
  for (const [key, ownerId, otherId, title, summary, body] of cases) {
    const owner = original.find(n => n.id === ownerId);
    const other = original.find(n => n.id === otherId);
    if (!owner || !other) continue;
    const id = 'node-cognition-discussion-' + key;
    copy.nodes.push({id,title,summary,body,kind:'案例推演',lens:'cognition',status:'待核实',
      sources:[...new Set([...owner.sources,...other.sources])].slice(0,3),x:copy.nodes.length*12,y:3100});
    for (const n of [owner,other]) copy.relations.push({id:'rel-'+id+'-'+n.id,source:n.id,target:id,
      label:'检验判断',reason:n.title+' · '+summary});
  }
  return copy;
}

// Thought experiments, separate from laboratory measurements.
const cases = [
  ['deadline','infra-speed-question','latency','平均更快，为什么仍会错过截止时间？','平均耗时会掩盖少数很慢的请求。','假设十次推理中九次用 10 毫秒，一次用 110 毫秒，平均为 20 毫秒。另一套系统每次都用 25 毫秒。若预算为 30 毫秒，前者超时一次，后者没有。比较两者时要同时报告超时次数。'],
  ['stop','question','feedback','杯子突然停下，外推还管用吗？','目标急停时，旧速度会把预测位置推过头。','若最后一帧恰好拍到停下的杯子，沿用位置没有运动误差。按此前每秒 200 毫米的速度再推 100 毫秒，就会多走 20 毫米。可以把急停前后分开统计，避免平均误差掩盖急停。'],
  ['threshold','experiment','latency','全都达标，能说一样准吗？','通过率相同，误差分布仍可能不同。','在 20 毫米门槛下，偏差 1 毫米和 19 毫米都通过。换成窄口容器，二者的区别才显现。复算实验 A 时保留原始误差，分别用 5、10、20 毫米重画曲线。'],
  ['unit','app-evaluation','task','一段视频算几次成功？','连续帧反映过程，完整抓放才是一次任务。','若一次抓取前 99 帧位置都准，最后一帧杯子滑落，任务仍失败。记录每次尝试的终态，再把逐帧误差作为解释失败的线索。'],
  ['queue','infra-batch-question','infra-scheduling','同一批图像一样新吗？','等待凑批让早到的帧承担更多延迟。','相机每 20 毫秒送一帧，四帧到齐立即处理。四帧分别等待 60、40、20、0 毫秒。若只记录批次启动和结束，四段等待会一起消失。'],
  ['budget','infra-budget-question','infra-e2e','省下的时间去了哪里？','局部提速未必缩短动作等待。','模型耗时从 50 降到 30 毫秒，数据搬运却从 5 增到 30 毫秒。若两段串行，总耗时反而增加 5 毫秒。若它们并行，应重新画时间线，不能照搬加法。'],
  ['occlusion','comparison','vision','漏检还是被挡住了？','画面里看不到杯子，不代表它已被拿走。','夹爪经过相机视线时，空桌面与被遮住的杯子可能产生相同的检测结果。对齐另一视角的录像，标出遮挡时段，再单独统计目标可见时的漏检。'],
  ['placement','app-requirements','task','放进托盘就算完成吗？','终态标准会改变同一次操作的评分。','杯子侧躺在托盘里，按中心点位置算成功，按直立可用算失败。测试前把区域、姿态和松手后的观察时长写清楚，再让两个人独立判读同一段录像。'],
  ['retry','app-evaluation','feedback','重试后成功，第一次怎么算？','允许重试的任务要区分首次成功和最终完成。','十次任务中六次首次成功，三次重试后成功。首次成功率是 60%，最终完成率是 90%。如果没有记录重试的额外时间，就不能判断哪种策略更省时。'],
  ['shift','app-gap-check','vision','换了房间就能定位失败原因吗？','同时变动的光照和背景会混淆归因。','先在原背景换光，再固定光照换背景，最后两项一起换。保持杯子、机位和任务一致。如果只有最后一组明显变差，要继续检查两个因素的共同影响。'],
  ['repeat','app-evidence-update','experiment','重复播放能增加证据吗？','重复计算能检查复现性，无法增加轨迹种类。','同一条直线轨迹重放一百次，仍然缺少转弯和急停。固定输入检查代码能否复算，再换轨迹和噪声种子检查结论能否推广。'],
  ['clock','infra-speed-question','infra-e2e','负延迟从哪里来？','跨设备直接相减，可能把时钟偏差当作耗时。','相机时间比控制器快 40 毫秒，实际传输只用 10 毫秒。用接收时间减拍摄时间会得到负 30 毫秒。先核对时钟同步和单位，再解释时间差。'],
] as const;
