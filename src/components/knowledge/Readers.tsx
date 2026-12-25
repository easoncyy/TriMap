'use client';
import type { AskKimi } from '../kimi/AskKimi';
import { useId, useState, type ReactNode } from 'react';
import type { Reference } from '../../lib/model';
import { safeHref, type Study, type Visit } from '../research/study';
import type { Media, StudyNode, StudyEdge } from '../research/catalog';

export type Navigation = { Assistant?: typeof AskKimi; study: Study; onVisit: (v: Visit, region?: string[]) => void };
export function Source({ value, children }: { value: string; children?: ReactNode }) {
  const href = safeHref(value, true);
  return href ? (
    <a className="study-source" href={href} target="_blank" rel="noopener noreferrer">
      {children || value} ↗
    </a>
  ) : (
    <span>{children || value}</span>
  );
}
function Illustration({ medium: m }: { medium: Media }) {
  const src = safeHref(m.src, true);
  const [broken, setBroken] = useState(false);
  const illustrated = m.type === 'image' || m.type === 'chart';
  return (
    <figure>
      {src && illustrated && !broken ? (
        <img
          loading="lazy"
          src={src}
          alt={m.alt}
          onError={() => setBroken(true)}
          referrerPolicy="no-referrer"
        />
      ) : (
        <Source value={m.src}>{m.alt}</Source>
      )}
      <small>来源 · {m.credit}</small>
    </figure>
  );
}
export function MediaList({ items }: { items?: Media[] }) {
  return items?.map((m, i) => <Illustration key={m.src + i} medium={m} />);
}

function ReferenceDetails({ item: r, prefix = '' }: { item: Reference; prefix?: string }) {
  return (
    <>
      <Source value={r.url.trim()}>
        {prefix}
        {r.title}
      </Source>
      <small>{[r.authors?.join('、'), r.year, r.reading].filter(Boolean).join(' · ')}</small>
    </>
  );
}
export function References({ study, ids }: { study: Study; ids?: string[] }) {
  return study.data.references
    .filter((r) => ids?.includes(r.id))
    .map((r) => (
      <div key={r.id}>
        <ReferenceDetails item={r} />
      </div>
    ));
}

export function overviewSection(node: StudyNode) {
  return node.extension?.sections?.find((s) => s.heading.trim() === '一句话理解' && s.body.trim());
}

type Citation = { value: string; reference?: Reference; ids: string[] };
export function nodeSources(study: Study, node: StudyNode) {
  const x = node.extension;
  const ids = new Set([
    ...(x?.referenceIds ?? []),
    ...(x?.sections?.flatMap((s) => s.referenceIds ?? []) ?? []),
  ]);
  const sources = new Map<string, Citation>();
  // Keep fragments and query parameters: they may locate different passages.
  for (const reference of study.data.references) {
    if (!ids.has(reference.id)) continue;
    const value = reference.url.trim();
    const key = safeHref(value) ?? value;
    const existing = sources.get(key);
    if (existing) existing.ids.push(reference.id);
    else sources.set(key, { value, reference, ids: [reference.id] });
  }
  for (const raw of node.sources) {
    const value = raw.trim();
    const key = safeHref(value, true) ?? value;
    if (value && !sources.has(key)) sources.set(key, { value, ids: [] });
  }
  return [...sources.values()];
}

export function SourceList({ sources, prefix }: { sources: Citation[]; prefix?: string }) {
  return sources.map(({ value, reference }, index) => (
    <div key={value} id={prefix && prefix + index}>
      {reference ? (
        <ReferenceDetails item={reference} prefix={prefix ? '[' + (index + 1) + '] ' : ''} />
      ) : (
        <Source value={value} />
      )}
    </div>
  ));
}

export function Nodes({ study, onVisit, ids, region }: { ids?: string[]; region?: string[] } & Navigation) {
  return ids?.map((id) =>
    study.byId.has(id) ? (
      <button key={id} onClick={() => onVisit({ kind: 'node', id }, region)}>
        {study.byId.get(id)?.title}
      </button>
    ) : null,
  );
}
export function Evidence({ study, onVisit, ids }: { ids?: string[] } & Navigation) {
  return study.data.evidence
    .filter((e) => ids?.includes(e.id))
    .map((e) => {
      const exp = study.data.experiments.find((x) => x.results.some((r) => r.id === e.resultId));
      return (
        <section key={e.id}>
          <small>
            {e.type} · {e.verification}
          </small>
          <p>{e.detail}</p>
          {e.locator && <p>{e.locator}</p>}
          <References study={study} ids={e.referenceIds} />
          {exp && <button onClick={() => onVisit({ kind: 'experiment', id: exp.id })}>{exp.title}</button>}
        </section>
      );
    });
}
export function Claims({ study, onVisit, ids }: { ids?: string[] } & Navigation) {
  return study.data.claims
    .filter((c) => ids?.includes(c.id))
    .map((c) => (
      <section key={c.id}>
        <small>
          {c.type}
        </small>
        <p>{c.statement}</p>
        {study.data.evidence
          .filter((e) => c.evidenceIds.includes(e.id))
          .map((e) => (
            <button key={e.id} onClick={() => onVisit({ kind: 'evidence', id: e.id })}>
              查看{e.type}依据 · {e.locator || e.verification}
            </button>
          ))}
      </section>
    ));
}
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section data-reading-section={title}>
      <h3>{title}</h3>
      {children}
    </section>
  );
}
function TextList({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <Section title={title}>
      {items.map((s, i) => (
        <p key={i}>{s}</p>
      ))}
    </Section>
  );
}
function SectionBody({ heading, body }: { heading: string; body: string }) {
  const lines = body.trim().split('\n');
  if (lines.length > 1 && lines.every((l) => l.includes('|'))) {
    const [head, ...rows] = lines.map((l) =>
      l
        .trim()
        .replace(/^\||\|$/g, '')
        .split('|'),
    );
    if (rows.every((r) => r.length === head.length))
      return (
        <div className="study-table" tabIndex={0}>
          <table aria-label={heading}>
            <thead>
              <tr>
                {head.map((h, i) => (
                  <th key={i}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((r) => !r.every((c) => /^:?-+:?$/.test(c.trim())))
                .map((r, i) => (
                  <tr key={i}>
                    {r.map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      );
  }
  return /公式|方程/.test(heading) ? (
    <pre>
      <code>{body}</code>
    </pre>
  ) : (
    <p>{body}</p>
  );
}
function Related({
  study,
  onVisit,
  ids,
  item,
}: { ids: string[]; item?: StudyNode['extension'] | StudyEdge } & Navigation) {
  const questions = study.questions(ids, item?.questionIds, item?.claimIds);
  const experiments = study.experiments(ids, item?.experimentIds);
  return (
    <>
      {!!questions.length && (
        <Section title="关联研究问题">
          {questions.map((q) => (
            <button key={q.id} onClick={() => onVisit({ kind: 'question', id: q.id })}>
              {q.question}
            </button>
          ))}
        </Section>
      )}
      {!!experiments.length && (
        <Section title="相关实验">
          {experiments.map((e) => (
            <button key={e.id} onClick={() => onVisit({ kind: 'experiment', id: e.id })}>
              {e.title}
            </button>
          ))}
        </Section>
      )}
      {!!item?.nextIds?.length && (
        <Section title="下一步探索">
          <Nodes ids={item.nextIds} study={study} onVisit={onVisit} />
        </Section>
      )}
    </>
  );
}

const caseNotes: Record<string,string> = {
  task:'把杯子放到指定区域，先分别记录是否找对、夹稳、放准。夹住后滑落和伸手时扑空都算失败，但前者需要检查夹持，后者要回看位置估计与时间戳。',
  vision:'画面里框对了杯子，夹爪仍可能碰到桌面。把目标框中心投到深度图检查，若中心落在空杯内部，测得的可能是杯底深度。此时要先确认接触位置。',
  latency:'从模型收到输入到给出结果只算一段。若杯子以每秒 200 毫米匀速移动，观测每旧 50 毫秒，直接沿用旧位置就会差 10 毫米。静止目标没有这项位移。',
  feedback:'重看一帧能更新位置，但如果夹爪已经遮住杯子，最新一帧也可能更差。比较两次观测时，同时记下时间戳与可见程度。',
  infra:'一次抓空应先查拍摄、入队、推理完成和执行四个时间点。若延迟尖峰来自排队，单独加速模型可能仍赶不上目标。',
  'infra-e2e':'从拍摄到动作生效计时。假设模型节约 30 毫秒，排队却增加 40 毫秒，执行时看到的场景反而旧了 10 毫秒。这是算例，需用同一时钟实测。',
  'infra-scheduling':'等更多帧一起算，最早到达的帧等得最久。固定输入频率，比较不同批量下每秒处理帧数和最慢一批请求的等待时间，才能发现吞吐提升的代价。',
  'infra-triton':'用它研究服务端怎样合并请求。回放相同到达序列，分别关闭和启用动态批处理，记录排队时间与吞吐。单路低频相机可能等不到第二个请求。',
  'infra-tensorrt':'比较优化前后的同一批杯子图像，固定硬件和输入尺寸，预热后既测耗时也核对杯沿定位偏差。只看引擎耗时会漏掉图像搬运的代价。',
  'infra-batch-question':'假设每秒处理的图像更多，但机械臂取到的仍是队头旧帧。我们会先比较动作发生时帧龄的第 95 百分位，再看吞吐。两者可能给出相反排序。',
  'infra-speed-question':'在实验 A 的转弯轨迹中，70 毫秒推理配合周期重观测有 260 帧达标，同耗时结合外推后有 480 帧达标。策略也影响结果，不能凭耗时给系统排名。',
  question:'实验 A 转弯组中，匀速外推从 70 毫秒改到 15 毫秒，达标帧从 304 增到 423。但 15 毫秒只沿用旧位置时仅 8 帧达标。比较速度前先固定策略。',
  comparison:'比较两条路线要一次只改一个因素。先固定外推策略比较延迟，再固定延迟比较策略。否则无法把误差变化归给其中任何一项。',
  experiment:'复算实验 A 时按 case 分组，将 within 列求和再除以组内帧数。每组 4 条轨迹各 120 帧，同一轨迹的相邻帧有关联，不能当作 480 次独立抓取。',
  course:'先画出从拍摄到夹取的时间线，再读实验 A，试着解释为什么同样的推理耗时会出现不同误差。解释不通时回查策略和观测时间。',
  'app-learning':'给一次抓空录像标出最后看清杯子和夹爪闭合的时刻。若缺少同步位置记录，只能列出可能原因，不能直接断定模型过慢。'
};

export function KnowledgeReader({
  node: n,
  onCompare,
  ...nav
}: { node: StudyNode; onCompare: () => void } & Navigation) {
  const x = n.extension;
  const overview = overviewSection(n);
  const summary = overview?.body ?? n.summary;
  const sources = nodeSources(nav.study, n);
  const prefix = useId() + '-source-';
  const citations = (ids?: string[]) =>
    ids?.length
      ? sources.map(
          (source, i) =>
            source.ids.some((id) => ids.includes(id)) && (
              <a
                key={i}
                href={'#' + prefix + i}
                aria-label={'来源 ' + (i + 1) + ' · ' + source.reference?.title}
              >
                来源 [{i + 1}]
              </a>
            ),
        )
      : null;
  const paragraphs = n.body.split(/\n\n+/);
  const segmented = paragraphs.length > 1 && paragraphs.every((p) => /^[^：\n]{1,18}：/.test(p));
  return (
    <div className="study-reader">
      <small>
        {[x?.nameEn, x?.difficulty, x?.minutes && x.minutes + ' 分钟'].filter(Boolean).join(' · ')}
      </small>
      {summary && (
        <Section title="30 秒概览">
          <p>{summary}</p>
          <MediaList items={overview?.media} />
          {citations(overview?.referenceIds)}
        </Section>
      )}
      {nav.Assistant && <nav.Assistant key={n.id} kind="node" id={n.id} onVisit={nav.onVisit} />}
      {caseNotes[n.id] && (
        <Section title="G65 的理解 · 桌面抓放">
          <p>{caseNotes[n.id]}</p>
          <a href="/showcase.html#evidence">课堂案例 · 延迟与运动误差 ↗</a>
        </Section>
      )}
      <button onClick={onCompare}>加入比较</button>
      {!!x?.prerequisiteIds?.length && (
        <Section title="前置知识">
          <Nodes {...nav} ids={x.prerequisiteIds} />
        </Section>
      )}
      <TextList title="技术原理" items={x?.principle ? [x.principle] : []} />
      <TextList title="输入" items={x?.inputs} />
      <TextList title="输出" items={x?.outputs} />
      <TextList title="实际案例" items={x?.applications} />
      <MediaList items={x?.media} />
      {x?.sections?.map(
        (s, i) =>
          s !== overview && (
            <Section key={i} title={s.heading}>
              <SectionBody {...s} />
              <MediaList items={s.media} />
              {citations(s.referenceIds)}
            </Section>
          ),
      )}
      <TextList title="局限与失败条件" items={x?.limitations} />
      {!x?.sections?.length &&
        n.body.trim() &&
        n.body.trim() !== n.summary.trim() &&
        (segmented ? (
          paragraphs.map((p, i) => {
            const split = p.indexOf('：');
            return (
              <Section title={p.slice(0, split)} key={i}>
                <p>{p.slice(split + 1)}</p>
              </Section>
            );
          })
        ) : (
          <p className="body-text">{n.body}</p>
        ))}
      {!!x?.claimIds?.length && (
        <Section title="研究分析">
          <Claims {...nav} ids={x.claimIds} />
        </Section>
      )}
      <Related {...nav} ids={[n.id]} item={x} />
      <div data-sources="">
        {!!sources.length && (
          <Section title="来源与依据">
            <SourceList sources={sources} prefix={prefix} />
          </Section>
        )}
      </div>
    </div>
  );
}
export function RelationReader({ edge: e, ...nav }: { edge: StudyEdge } & Navigation) {
  const ids = [e.source, e.target];
  const urls = e.reason.match(/https?:\/\/[^\s；。，、）]+/g) ?? [];
  const endpoints = nav.study.nodes.filter((n) => ids.includes(n.id));
  // A node's documented limitations are context, never a new claim about the edge.
  const context = endpoints.filter((n) => n.extension?.limitations?.length || n.extension?.principle);
  return (
    <div className="study-reader">
      <small>关系类型</small>
      <h2>{e.label}</h2>
      <div>
        <Nodes {...nav} ids={[e.source]} /> → <Nodes {...nav} ids={[e.target]} />
      </div>
      <Section title="为什么相关">
        <p>{e.reason || '尚未填写关系说明'}</p>
      </Section>
      {nav.Assistant && <nav.Assistant key={e.id} kind="relation" id={e.id} onVisit={nav.onVisit} />}
      <TextList title="机制解释" items={e.mechanism ? [e.mechanism] : []} />
      <TextList title="成立条件" items={e.conditions} />
      <TextList title="局限性" items={e.limitations} />
      {!!(e.claimIds?.length || e.referenceIds?.length || urls.length) && (
        <Section title="证据来源">
          <Claims {...nav} ids={e.claimIds} />
          <References study={nav.study} ids={e.referenceIds} />
          {urls.map((s, i) => (
            <Source key={i} value={s} />
          ))}
        </Section>
      )}
      {!!context.length && (
        <Section title="端点的机制与适用边界">
          {context.map((n) => (
            <details key={n.id}>
              <summary>{n.title}</summary>
              {n.extension?.principle && <p>{n.extension.principle}</p>}
              {n.extension?.limitations?.map((limit, i) => (
                <p key={i}>{limit}</p>
              ))}
            </details>
          ))}
        </Section>
      )}
      <Related {...nav} ids={ids} item={e} />
      {!e.nextIds?.length && (
        <Section title="下一步探索">
          <Nodes {...nav} ids={ids} />
        </Section>
      )}
    </div>
  );
}
