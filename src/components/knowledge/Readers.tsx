'use client';
import { useId, useState, type ReactNode } from 'react';
import type { Reference } from '../../lib/model';
import { safeHref, type Study, type Visit } from '../research/study';
import type { Media, StudyNode, StudyEdge } from '../research/catalog';

export type Navigation = { study: Study; onVisit: (v: Visit, region?: string[]) => void };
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
            {e.type} · {e.verification} · {e.review}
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
          {c.type} · {c.review}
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
        {[x?.nameEn, x?.difficulty, x?.minutes && x.minutes + ' 分钟', x?.review].filter(Boolean).join(' · ')}
      </small>
      {summary && (
        <Section title="30 秒概览">
          <p>{summary}</p>
          <MediaList items={overview?.media} />
          {citations(overview?.referenceIds)}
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
