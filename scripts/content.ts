import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { seed } from '../src/lib/seed';
import { courseSeed as graph } from '../src/content/registry';
import { checkContent } from '../src/content/check';
import { prepareDraft } from '../src/content/migration';
import baseline from '../src/content/baseline.json';

async function run() {
  const [command, input, output] = process.argv.slice(2);
  const { errors, warnings, coverage } = checkContent(graph);
  const nodeIds = new Set(baseline.nodes);
  const edges = new Map(Object.entries(baseline.relations));
  for (const n of graph.nodes) {
    if (!nodeIds.delete(n.id) && !/^node-(domain|ecosystem|cognition)-[a-z0-9]+(-[a-z0-9]+)*$/.test(n.id))
      errors.push('新增节点 ID 不合规 ' + n.id);
  }
  for (const e of graph.relations) {
    if (edges.has(e.id)) {
      if (edges.get(e.id) !== e.source + '>' + e.target) errors.push('原关系端点变化 ' + e.id);
      edges.delete(e.id);
    } else if (!/^rel-[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)) errors.push('新增关系 ID 不合规 ' + e.id);
  }
  for (const id of [...nodeIds, ...edges.keys()]) errors.push('基线 ID 缺失 ' + id);

  if (!errors.length) {
    const original = JSON.stringify(seed);
    const migrated = prepareDraft(seed, graph);
    if (!isDeepStrictEqual(migrated, prepareDraft(migrated, graph)) || JSON.stringify(seed) !== original)
      errors.push('迁移不幂等或改写原始输入');
    for (const n of seed.nodes) {
      const row = migrated.nodes.find((x) => x.id === n.id);
      if (!row || !Object.entries(n).every(([k, v]) => isDeepStrictEqual(row[k as keyof typeof row], v)))
        errors.push('旧字段丢失 ' + n.id);
    }
  }
  if (command === 'links') {
    const urls = new Set([
      ...graph.nodes.flatMap((n) => n.sources.filter((s) => /^https?:/i.test(s))),
      ...(graph.research?.references.map((r) => r.url) ?? []),
    ]);
    for (const n of graph.nodes) {
      const x = n.extension;
      for (const media of [...(x?.media ?? []), ...(x?.sections?.flatMap((s) => s.media ?? []) ?? [])])
        urls.add(media.src);
    }
    for (const e of graph.research?.experiments ?? [])
      for (const r of e.results) for (const m of r.artifacts) urls.add(m.src);
    const remote: string[] = [];
    for (const url of urls) {
      if (url.startsWith('/')) {
        const path = resolve('public', url.slice(1));
        if (!path.startsWith(resolve('public') + sep) || !existsSync(path))
          errors.push('缺少本地资源 ' + url);
      } else {
        try {
          const parsed = new URL(url);
          if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password)
            throw Error();
          remote.push(url);
        } catch {
          errors.push('链接格式不合法 ' + url);
        }
      }
    }
    console.log('去重链接', urls.size, '远程', remote.length);
    if (input === '--online') {
      const queue = [...remote];
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          while (queue.length) {
            const url = queue.pop()!;
            try {
              const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(8000) });
              if (!response.ok) warnings.push('需人工复查 HTTP ' + response.status + ' ' + url);
            } catch {
              warnings.push('连接未确认 ' + url);
            }
          }
        }),
      );
    } else console.log('离线检查，追加 -- --online 可探测 HTTP HEAD');
  }
  if (command === 'prepare' && !errors.length) {
    if (!input || !output) throw Error('需提供导出文件与新候选文件路径');
    const current = JSON.parse(readFileSync(input, 'utf8'));
    if (
      current.meta?.id !== 'g65' ||
      !current.meta.course ||
      current.meta.canEdit !== true ||
      current.draft !== null
    )
      throw Error('仅接受无草稿的 G65 维护者导出');
    const candidate = prepareDraft(current, graph);
    writeFileSync(output, JSON.stringify({ action: 'draft', ...candidate }, null, 2), {
      flag: 'wx',
      mode: 0o600,
    });
    console.log('已生成本地草稿候选，尚未写入数据库');
  }
  if (command === 'report')
    console.log(
      JSON.stringify(
        {
          coverage,
          errors,
          warnings,
          catalog: Object.fromEntries(Object.entries(graph.research ?? {}).map(([k, v]) => [k, v.length])),
        },
        null,
        2,
      ),
    );
  else {
    if (command !== 'coverage') for (const warning of warnings) console.warn('提醒', warning);
    for (const error of errors) console.error('阻塞', error);
    const { nodes, relations, sourced, structured } = coverage;
    console.log(
      nodes +
        ' 个节点，' +
        relations +
        ' 条关系，来源 ' +
        sourced +
        '/' +
        nodes +
        ' (' +
        ((100 * sourced) / nodes).toFixed(1) +
        '%)，分段 ' +
        structured +
        '/' +
        nodes,
    );
    console.log(errors.length + ' 个阻塞，' + warnings.length + ' 个提醒');
  }
  if (errors.length) process.exitCode = 1;
}
run().catch((error) => {
  console.error('阻塞', error.message);
  process.exitCode = 1;
});
