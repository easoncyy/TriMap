'use client';
import styles from './study.module.css';
import LunarDial from './LunarDial';
import { useMotion } from '../visual/ObservatoryFrame';
import { MusicButton } from '../visual/MusicButton';
import { PointerLight } from './PointerLight';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  CornerDownLeft,
  Columns2,
  FlaskConical,
  House,
  Library,
  Route,
  Search,
  X,
} from 'lucide-react';
import {
  categories,
  compare,
  identity,
  search,
  views,
  type Journey,
  type Pair,
  type StudyView,
  type Visit,
} from '../research/study';
import type { StudyNode } from '../research/catalog';
import {
  Claims,
  Evidence,
  MediaList,
  Nodes,
  References,
  Section,
  SourceList,
  nodeSources,
  overviewSection,
  type Navigation,
} from '../knowledge/Readers';

type PickPair = { pair: Pair; onPair: (p: Pair) => void };
type Props = Navigation &
  PickPair & {
    view: StudyView;
    onOpen: (view: StudyView) => void;
    onClose: () => void;
    onStart: (id: string, index: number) => void;
    progress: Record<string, number>;
    recent: string[];
    target?: Visit;
    renderArchive?: (visit: Navigation['onVisit']) => ReactNode;
    renderLaboratory?: (id?: string) => ReactNode;
  };

const tools = {
  search: [Search, 'Search'],
  journeys: [Route, 'Learning paths'],
  compare: [Columns2, 'Comparison'],
  lab: [FlaskConical, 'Laboratory'],
  research: [Library, 'Research'],
} as const;

function RouteChart({
  journey,
  index,
  saved,
  onStart,
}: {
  journey: Journey;
  index: number;
  saved?: number;
  onStart: Props['onStart'];
}) {
  // Every star is a real station, coloured by its map. The ring marks the current stop.
  const points = journey.steps.map(({ node }, i) => ({
    x: 12 + (100 * i) / Math.max(1, journey.steps.length - 1),
    y: 32 + 17 * Math.sin((i + 0.3) * 1.9 + index * 1.4),
    color: 'var(--atlas-lens-' + node.lens + ')',
  }));
  const line = points.map((p) => p.x + ',' + p.y).join(' ');
  return (
    <div className={styles.chart}>
      <svg aria-hidden="true" viewBox="0 0 124 64" fill="none">
        <polyline points={line} stroke="currentColor" />
        <polyline points={line} pathLength="1" stroke="var(--highlight)" />
        {points.map(({ x, y, color }, i) => (
          <g key={i} transform={'translate(' + x + ' ' + y + ')'}>
            {i === saved && <circle stroke={color} r="10" />}
            <circle fill={color} opacity=".12" r="7" />
            <path fill={color} d="M0 -5L3.6 0L0 5L-3.6 0Z" />
          </g>
        ))}
      </svg>
      {points.map(({ x, y }, i) => {
        const title = '从第 ' + (i + 1) + ' 站开始 · ' + journey.steps[i].node.title;
        return (
          <button
            key={i}
            title={title}
            aria-label={title}
            style={{ left: (100 * x) / 124 + '%', top: (100 * y) / 64 + '%' }}
            onClick={() => onStart(journey.id, i)}
          />
        );
      })}
    </div>
  );
}

function SearchBox({ study, onVisit, recent }: Navigation & Pick<Props, 'recent'>) {
  const [query, setQuery] = useState(''),
    [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const suggestions = !query.trim() && !recent.length;
  const results = suggestions
    ? study.entries.filter((e) => e.kind === 'journey')
    : query.trim()
      ? search(study.entries, query)
      : recent.flatMap((key) => study.entries.filter((e) => identity(e) === key));
  const row = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    row.current?.scrollIntoView({ block: 'nearest' });
  }, [cursor, query]);
  return (
    <>
      <div className={styles.search}>
        <label htmlFor="study-search">搜索节点、论文、研究问题、实验与路线</label>
        <div>
          <Search size={19} aria-hidden="true" />
          <input
            ref={input}
            id="study-search"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls="study-results"
            aria-activedescendant={results[cursor] ? 'result-' + cursor : undefined}
            placeholder="中文名称、缩写或别名"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || !results.length) return;
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                setCursor((cursor + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
              } else if (e.key === 'Enter' && results[cursor]) {
                e.preventDefault();
                onVisit(results[cursor]);
              }
            }}
          />
          {query && (
            <button
              aria-label="清空搜索"
              onClick={() => {
                setCursor(0);
                setQuery('');
                input.current?.focus();
              }}
            >
              <X size={17} />
            </button>
          )}
        </div>
        <p role="status">
          {query.trim()
            ? results.length
              ? '找到 ' + results.length + ' 项'
              : '没有匹配结果，请换个关键词。'
            : results.length
              ? suggestions
                ? '推荐路线'
                : '最近访问'
              : '暂无最近访问记录。'}
        </p>
        <span aria-hidden="true">↑ ↓ 切换　↵ 打开</span>
      </div>
      <div role="listbox" aria-label="全局搜索结果" id="study-results">
        {results.map((e, i) => (
          <button
            role="option"
            id={'result-' + i}
            tabIndex={-1}
            key={identity(e)}
            data-study-result={e.kind}
            ref={i === cursor ? row : undefined}
            aria-selected={cursor === i}
            onClick={() => onVisit(e)}
          >
            <small>{categories[e.kind]}</small>
            <span>{e.title}</span>
            {i === cursor && <CornerDownLeft size={16} aria-hidden="true" />}
          </button>
        ))}
      </div>
    </>
  );
}

function Comparison({ study, pair, onPair, onVisit }: Navigation & PickPair) {
  const left = study.byId.get(pair[0]),
    right = study.byId.get(pair[1]);
  const diff = left && right ? compare(study, left, right) : null;
  const curated = study.data.comparisons.filter(
    (c) => c.nodeIds.length === 2 && c.nodeIds.every((id) => study.byId.has(id)),
  );
  function row(title: string, render: (n: StudyNode, i: number) => ReactNode) {
    if (!left || !right) return;
    return (
      <section>
        <h3>{title}</h3>
        <div className="study-columns">
          {[left, right].map((n, i) => (
            <div key={n.id}>{render(n, i) || '未提供'}</div>
          ))}
        </div>
      </section>
    );
  }
  return (
    <div data-compare="">
      {!!curated.length && (
        <Section title="精选比较">
          {curated.map((c) => (
            <button
              key={c.id}
              aria-pressed={pair[0] === c.nodeIds[0] && pair[1] === c.nodeIds[1]}
              onClick={() => onPair([c.nodeIds[0], c.nodeIds[1]])}
            >
              {c.title}
            </button>
          ))}
        </Section>
      )}
      <div className="study-columns">
        {pair.map((id, i) => {
          const change = (next: string) => onPair(i ? [pair[0], next] : [next, pair[1]]);
          return (
            <div key={i}>
              <label>
                对象 {i + 1}
                <select value={id} onChange={(e) => change(e.target.value)}>
                  <option value="">请选择节点</option>
                  {study.nodes
                    .filter((n) => n.id !== pair[1 - i])
                    .map((n) => (
                      <option value={n.id} key={n.id}>
                        {n.title}
                      </option>
                    ))}
                </select>
              </label>
              {id && (
                <button aria-label={'移除对象 ' + (i + 1)} onClick={() => change('')}>
                  移除
                </button>
              )}
            </div>
          );
        })}
      </div>
      {!diff ? (
        <p>选择两个不同的节点，查看共同关联与前置知识。</p>
      ) : (
        <>
          {diff.curated && (
            <Section title={diff.curated.title}>
              <small>{diff.curated.review}</small>
              <dl>
                {diff.curated.criteria.map((item, i) => {
                  const sep = item.indexOf('｜');
                  return sep > 0 ? (
                    <div key={i}>
                      <dt>{item.slice(0, sep)}</dt>
                      <dd>{item.slice(sep + 1)}</dd>
                    </div>
                  ) : (
                    <div key={i}>
                      <dt>{item}</dt>
                    </div>
                  );
                })}
              </dl>
              <Claims ids={diff.curated.claimIds} study={study} onVisit={onVisit} />
            </Section>
          )}
          {row('概览', (n) => (
            <>
              <button onClick={() => onVisit({ kind: 'node', id: n.id })}>{n.title}</button>
              <p>{overviewSection(n)?.body || n.summary || n.body}</p>
            </>
          ))}
          {row('输入', (n) => n.extension?.inputs?.join('、'))}
          {row('输出', (n) => n.extension?.outputs?.join('、'))}
          {row('技术原理', (n) => n.extension?.principle)}
          {row('局限', (n) => n.extension?.limitations?.join('、'))}
          <Section title="共同前置知识">
            {diff.prerequisites.length ? (
              <Nodes study={study} onVisit={onVisit} ids={diff.prerequisites.map((n) => n.id)} />
            ) : (
              '暂无共同标注'
            )}
          </Section>
          <Section title="共同关联节点">
            {diff.common.length ? (
              <Nodes study={study} onVisit={onVisit} ids={diff.common.map((n) => n.id)} />
            ) : (
              '暂无共同邻接节点'
            )}
          </Section>
          {row('独有技术依赖（按已标注前置知识）', (_, i) =>
            diff.only[i].length ? (
              <Nodes study={study} onVisit={onVisit} ids={diff.only[i].map((n) => n.id)} />
            ) : (
              '暂无独有标注'
            ),
          )}
          {row('研究依据', (n) => (
            <>
              <SourceList sources={nodeSources(study, n)} />
              <Claims study={study} onVisit={onVisit} ids={n.extension?.claimIds} />
            </>
          ))}
        </>
      )}
    </div>
  );
}
function Research({ target, ...nav }: Navigation & Pick<Props, 'target'>) {
  const { study, onVisit } = nav;
  const [question, setQuestion] = useState(target?.kind === 'question' ? target.id : '');
  const [ascending, setAscending] = useState(false);
  const q = study.data.questions.find((q) => q.id === question);
  const records = study.records.filter(
    (r) => (!q || r.questionIds.includes(q.id)) && (target?.kind !== 'record' || r.id === target.id),
  );
  if (ascending) records.reverse();
  if (target?.kind === 'reference') return <References study={study} ids={[target.id]} />;
  if (target?.kind === 'evidence') return <Evidence {...nav} ids={[target.id]} />;
  return (
    <>
      <div className={styles.filter}>
        <label>
          按研究问题筛选
          <select value={question} onChange={(e) => setQuestion(e.target.value)}>
            <option value="">全部问题</option>
            {study.data.questions.map((q) => (
              <option key={q.id} value={q.id}>
                {q.question}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => setAscending(!ascending)}>
          {ascending ? <ArrowUpWideNarrow size={16} /> : <ArrowDownWideNarrow size={16} />}
          {ascending ? '最早在前' : '最新在前'}
        </button>
      </div>
      {q && (
        <Section title={q.question}>
          <small>{q.review}</small>
          <Claims {...nav} ids={q.claimIds} />
          {q.nodeIds
            .flatMap((id) => study.byId.get(id)?.extension?.sections ?? [])
            .filter((s) => /未解决|未决问题/.test(s.heading))
            .map((s, i) => (
              <p key={i}>尚未解决 · {s.body}</p>
            ))}
          <Nodes {...nav} ids={q.nodeIds} region={q.nodeIds} />
        </Section>
      )}
      {!records.length && <p>尚无相关研究记录。</p>}
      {records.map((r) => (
        <article
          key={r.id}
          data-research-record={r.id}
          data-added={r.changes?.some((c) => c.startsWith('新增')) || undefined}
        >
          <small>
            {r.date.slice(0, 10)} · {r.review || '图谱发布记录'}
          </small>
          <h3>修改依据</h3>
          <p>{r.reason}</p>
          {r.changes?.map((c, i) => (
            <p key={i}>{c}</p>
          ))}
          <Evidence {...nav} ids={r.evidenceIds} />
          {r.reflection && (
            <>
              <h3>认知变化与未解决的问题</h3>
              <p>{r.reflection}</p>
            </>
          )}
          {!!r.unresolved?.length && (
            <Section title="未解决的问题">
              <p>{r.unresolved.join('\n')}</p>
            </Section>
          )}
          {study.data.questions
            .filter(
              (q) =>
                r.questionIds.includes(q.id) &&
                study.data.claims.some((c) => q.claimIds.includes(c.id) && c.type === '待验证假设'),
            )
            .map((q) => (
              <button key={q.id} onClick={() => setQuestion(q.id)}>
                待验证 · {q.question}
              </button>
            ))}
          {r.next && (
            <>
              <h3>下一步计划</h3>
              <p>{r.next}</p>
            </>
          )}
          <Nodes {...nav} ids={r.nodeIds} region={r.nodeIds} />
        </article>
      ))}
    </>
  );
}

export function StudyDialog({
  view,
  onClose,
  onOpen,
  onStart,
  target,
  progress,
  recent,
  pair,
  onPair,
  renderArchive,
  renderLaboratory,
  ...nav
}: Props) {
  const { study, onVisit } = nav;
  const dialog = useRef<HTMLDialogElement>(null);
  const motion = useMotion();
  const lunar = view === 'lab' || view === 'journeys';
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    dialog.current?.querySelector<HTMLElement>(view === 'search' ? 'input' : 'h2')?.focus();
    dialog.current?.querySelector('.study-body')?.scrollTo(0, 0);
  }, [view, target]);
  const experiments = study.data.experiments.filter((e) => !target || e.id === target.id);
  const [ViewIcon, label] = tools[view];
  return (
    <dialog
      className={styles.dialog}
      data-laboratory={(view === 'lab' && !!renderLaboratory) || undefined}
      data-study-view={view}
      data-has-moon={lunar || undefined}
      data-still={motion.still || undefined}
      ref={dialog}
      aria-labelledby="study-title"
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) onClose();
      }}
    >
      <div>
        <header>
          <ViewIcon aria-hidden="true" size={22} strokeWidth={1.5} />
          <h2 id="study-title" tabIndex={-1}>
            {views[view]}
          </h2>
          <span aria-hidden="true">{label}</span>
          <a className={styles.home} href="/" aria-label="返回首页">
            <House size={16} aria-hidden="true" /> 首页
          </a>
          <MusicButton />
          <button aria-label="关闭窗口，返回星图" title="关闭窗口，返回星图" onClick={onClose}>
            返回星图 <X size={16} aria-hidden="true" />
          </button>
        </header>
        <nav aria-label="学习工具">
          {(Object.keys(views) as StudyView[]).map((key) => {
            const [Icon] = tools[key];
            return (
              <button key={key} aria-pressed={view === key} onClick={() => onOpen(key)}>
                <Icon size={16} aria-hidden="true" /> {views[key]}
              </button>
            );
          })}
        </nav>
        {lunar && <LunarDial motion={motion} />}
        <div className={styles.stage}>
          <PointerLight mode={view} paused={motion.still} />
          <div className="study-body" key={view}>
            {target && (
              <button onClick={() => onOpen(view)}>
                <ArrowLeft size={16} />
                返回{views[view]}
              </button>
            )}
            {view === 'search' && <SearchBox {...nav} recent={recent} />}
            {view === 'journeys' && (
              <>
                {!study.journeys.length && <p>当前图谱没有完整的学习路线。可通过搜索浏览现有知识。</p>}
                {study.journeys.map((j, i) => {
                  const saved = progress[j.id],
                    finished = saved === j.steps.length;
                  return (
                    <article key={j.id} className={styles.route} aria-labelledby={j.id}>
                      <RouteChart journey={j} saved={saved} index={i} onStart={onStart} />
                      <div>
                        <small>
                          {String(i + 1).padStart(2, '0')}　/　{j.steps.length} 站
                          {finished ? ' · 已完成' : ''}
                        </small>
                        <h3 id={j.id}>{j.title}</h3>
                        <p>{j.steps.map((s) => s.node.title).join(' · ')}</p>
                      </div>
                      <div>
                        {saved !== undefined && !finished && (
                          <button className="study-primary" onClick={() => onStart(j.id, saved)}>
                            继续第 {saved + 1} 站 <ArrowRight size={16} />
                          </button>
                        )}
                        <button onClick={() => onStart(j.id, 0)}>
                          {saved === undefined ? '开始学习' : '重新开始'} <ArrowRight size={16} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </>
            )}
            {view === 'compare' && <Comparison {...nav} pair={pair} onPair={onPair} />}
            {view === 'research' && !target && renderArchive?.(onVisit)}
            {view === 'research' && (
              <Research {...nav} key={target ? identity(target) : 'timeline'} target={target} />
            )}
            {view === 'lab' && renderLaboratory && !!experiments.length
              ? renderLaboratory(target?.id)
              : view === 'lab' && (
                  <>
                    {!experiments.length && <p>当前图谱尚未登记实验。</p>}
                    {experiments.map((e) => (
                      <article key={e.id}>
                        <small>
                          {{ code: '代码运行', simulation: '模拟实验', device: '设备实验' }[e.kind]} ·{' '}
                          {{ planned: '计划中', running: '进行中', completed: '已完成' }[e.state]} ·{' '}
                          {e.review}
                        </small>
                        <h3>{e.title}</h3>
                        <p>{e.protocol}</p>
                        {e.results.map((r) => (
                          <section key={r.id}>
                            <small>
                              {r.recordedAt} · {r.review}
                            </small>
                            <p>{r.conditions}</p>
                            <p>{r.observation}</p>
                            <MediaList items={r.artifacts} />
                          </section>
                        ))}
                        <Nodes {...nav} ids={e.nodeIds} />
                      </article>
                    ))}
                  </>
                )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
