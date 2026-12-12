'use client';
import type { ReactNode } from 'react';
import type { VisualProps } from '../course-interfaces';
import type { Reference, ResearchQuestion, ResearchRevision, Experiment } from '../../lib/model';
import { ArrowUpRight } from 'lucide-react';
import s from './observatory.module.css';
import r from './reading.module.css';
import { Crystal } from './Optics';
import { PointerLight } from '../research/PointerLight';
import { Mark, MotionButton, useMotion } from './ObservatoryFrame';
import { MusicButton } from './MusicButton';

export function ReadingSurface({
  children,
  lens,
  reducedMotion,
  title,
  mapHref = '/map/?atlas=g65',
}: VisualProps & { children: ReactNode; title: string; mapHref?: string }) {
  const motion = useMotion(reducedMotion);
  return (
    <div
      data-still={motion.still || undefined}
      className={[s['observatory-frame'], r.scope, r.sheet].join(' ')}
      style={{ '--lens': 'var(--atlas-lens-' + lens + ')' } as React.CSSProperties}
    >
      <PointerLight mode="reading" paused={motion.still} />
      <header className={r.bar}>
        <a href="/">
          <Mark />
          TriMap · 光谱
        </a>
        <a href={mapHref}>
          知识星图 <ArrowUpRight size={15} />
        </a>
        <MusicButton />
        <MotionButton {...motion} />
      </header>
      <main className={r.main}>
        {title && <h1>{title}</h1>}
        {children}
      </main>
    </div>
  );
}

export function PaperCard({ item }: { item: Reference }) {
  return (
    <article className={r.record}>
      <small>论文 · {item.reading}</small>
      <h3>{item.title}</h3>
      <p>{[item.authors?.join('、'), item.year, item.doi].filter(Boolean).join(' · ')}</p>
      {/^https?:\/\//i.test(item.url) && (
        <a href={item.url} target="_blank" rel="noreferrer">
          查看原文 <ArrowUpRight size={14} />
        </a>
      )}
    </article>
  );
}

export function QuestionCard({ item, children }: { item: ResearchQuestion; children?: ReactNode }) {
  return (
    <article className={r.record} data-question="">
      <small>研究问题 · {item.review}</small>
      <h3>{item.question}</h3>
      {children}
    </article>
  );
}

export function ExperimentReport({ item }: { item: Experiment }) {
  return (
    <article className={r.record}>
      <small>
        {{ code: '代码实验', simulation: '模拟实验', device: '设备实验' }[item.kind]} ·{' '}
        {{ planned: '计划中', running: '进行中', completed: '已完成' }[item.state]} · {item.review}
      </small>
      <h3>{item.title}</h3>
      <p>{item.protocol}</p>
      {item.results.map((result) => (
        <section key={result.id}>
          <small>
            {result.recordedAt} · {result.review}
          </small>
          <p>{result.conditions}</p>
          <p>{result.observation}</p>
          {result.artifacts.map((a) => (
            <a key={a.src} href={a.src}>
              {a.alt} ↗
            </a>
          ))}
        </section>
      ))}
    </article>
  );
}

export function Timeline({
  items,
  onLocate,
}: {
  items: readonly ResearchRevision[];
  onLocate?: (id: string) => void;
}) {
  if (!items.length) return <p>当前图谱还没有研究记录。</p>;
  return (
    <div>
      {[...items]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((e) => (
          <article key={e.id} data-research-record={e.id}>
            <small>
              {e.date} · {e.review}
            </small>
            <h3>修改依据</h3>
            <p>{e.reason}</p>
            <h3>认知变化</h3>
            <p>{e.reflection}</p>
            <h3>下一步计划</h3>
            <p>{e.next}</p>
            {onLocate &&
              e.nodeIds.map((id) => (
                <button key={id} onClick={() => onLocate(id)}>
                  {id} ↗
                </button>
              ))}
          </article>
        ))}
    </div>
  );
}
export function MaterialKey() {
  return (
    <ul className={r.materials}>
      {(['source', 'concept', 'paper', 'dataset', 'question', 'experiment'] as const).map((form, i) => (
        <li key={form}>
          <Crystal material={form} />
          {['核心任务', '技术概念', '论文', '数据集', '研究问题', '实验'][i]}
        </li>
      ))}
    </ul>
  );
}
