'use client';
import { AskKimi } from '../kimi/AskKimi';

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Compass, Link2, Network, Search, X } from 'lucide-react';
import { lenses, type Graph, type Lens } from '../../lib/model';
import { needsWorkbench } from '../../lib/map-link';
import { getEcosystemNavigation } from '../../content/ecosystem/navigation';
import CourseArchive from '../CourseArchive';
import { useCourseInteractions } from '../journey';
import { Laboratory } from '../laboratory';
import type { Published } from '../research/catalog';
import { views, type StudyView } from '../research/study';
import { KnowledgeReader, RelationReader, Nodes, Section } from '../knowledge/Readers';
import { PointerLight } from '../research/PointerLight';
import { MotionButton, type useMotion } from './ObservatoryFrame';
import { MusicButton } from './MusicButton';
import OrbitStage from './OrbitStage';
import reading from './reading.module.css';
import studyStyles from '../research/study.module.css';
import s from './orbit.module.css';

export type OrbitSnapshot = Graph & { revisions?: Published[] };
type Props = {
  graph?: OrbitSnapshot;
  startAtMap: boolean;
  failed: boolean;
  motion: ReturnType<typeof useMotion>;
};
const first = { domain: 'task', ecology: 'lerobot', cognition: 'question' };
const maps = Object.keys(lenses) as Lens[];
function resolve(graph: Graph, params: URLSearchParams) {
  const explicit = graph.nodes.find((n) => n.id === params.get('focus'));
  const lens = maps.find((v) => v === params.get('lens')) ?? explicit?.lens ?? 'domain';
  return explicit?.lens === lens
    ? explicit.id
    : (graph.nodes.find((n) => n.id === first[lens] && n.lens === lens)?.id ??
        graph.nodes.find((n) => n.lens === lens)?.id ??
        graph.nodes[0]?.id);
}
function Reader({
  children,
  title,
  close,
  paused,
}: {
  children: ReactNode;
  title: string;
  close: () => void;
  paused: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      className={s.reader}
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <header>
        <span>知识星图</span>
        <button onClick={close}>
          返回星图 <X size={18} />
        </button>
        <MusicButton />
      </header>
      <div className={s.scroller}>
        <article className={studyStyles.reader}>
          <PointerLight mode="reading" paused={paused} />
          <h2>{title}</h2>
          {children}
        </article>
      </div>
    </dialog>
  );
}
export default function OrbitAtlas({ graph, startAtMap, failed, motion }: Props) {
  const container = useRef<HTMLElement>(null);
  const [focus, setFocus] = useState('');
  const [detail, setDetail] = useState<string>();
  const [notice, notify] = useState('');
  const [inView, setInView] = useState(startAtMap);
  const prior = useRef('');
  const saved = useRef({ ...first });
  const archive = useMemo(() => graph && getEcosystemNavigation(graph), [graph]);
  const selected = graph?.nodes.find((n) => n.id === focus) ?? graph?.nodes[0];
  const lens = selected?.lens ?? 'domain';
  const nodes = useMemo(() => graph?.nodes.filter((n) => n.lens === lens) ?? [], [graph, lens]);
  const index = Math.max(
    0,
    nodes.findIndex((n) => n.id === selected?.id),
  );
  const relation = graph?.relations.find((e) => e.id === detail);
  function scroll() {
    const el = container.current!;
    if (Math.abs(el.getBoundingClientRect().top) > 3) {
      el.scrollIntoView({ behavior: motion.still ? 'instant' : 'smooth' });
    }
  }
  function locate(id: string, edge?: string) {
    setFocus(id);
    setDetail(edge ?? 'node');
    if (!inView) scroll();
  }
  const ui = useCourseInteractions({
    graph: archive?.studyGraph ?? graph ?? null,
    atlasId: 'g65',
    selected,
    relation,
    lens,
    versions: graph?.revisions,
    renderArchive: archive ? (onVisit) => <CourseArchive archive={archive} onVisit={onVisit} /> : undefined,
    Laboratory,
    notify,
    blocked: !!detail,
    onLocate: locate,
    onRelation(id) {
      const edge = graph?.relations.find((e) => e.id === id);
      if (edge) locate(edge.source, id);
    },
    onEnter() {
      prior.current =
        focus || (graph && resolve(graph, new URLSearchParams(location.search))) || first.domain;
    },
    onExit() {
      setFocus(prior.current);
    },
    onStep(journey, step) {
      const station = ui.study.journeys.find((j) => j.id === journey)?.steps.find((t) => t.id === step);
      if (station) setFocus(station.nodeId);
      setDetail(undefined);
      scroll();
    },
  });
  const state = new URLSearchParams({ atlas: 'g65', lens, focus: selected?.id ?? first[lens] });
  if (ui.session) {
    state.set('journey', ui.session.id);
    state.set('step', String(ui.session.index + 1));
  } else if (ui.dialog) state.set('study', ui.dialog.view);
  const url = '/map/?' + state.toString();

  useLayoutEffect(() => {
    const el = container.current!;
    if (startAtMap) {
      el.focus({ preventScroll: true });
      el.scrollIntoView({ behavior: 'instant' });
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.intersectionRatio >= 0.45);
      },
      { threshold: [0, 0.45] },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [startAtMap]);
  useLayoutEffect(() => {
    if (graph) setFocus(resolve(graph, new URLSearchParams(location.search)) ?? '');
  }, [graph]);
  useEffect(() => {
    if (!focus || !selected) return;
    saved.current[lens] = selected.id;
    if (inView || ui.dialog) {
      if (location.pathname + location.search !== url) history.replaceState(history.state, '', url);
    } else if (location.pathname === '/map/' || location.pathname === '/map') {
      history.replaceState(history.state, '', '/');
    }
  }, [url, focus, inView, ui.dialog, ui.session, selected, lens]);
  useEffect(() => {
    // A dialog can also open from the hero or the lab footer. Keep its
    // explicit return target directly underneath, including on shortcut entry.
    if (ui.dialog && !inView) container.current!.scrollIntoView({ behavior: 'instant' });
  }, [ui.dialog, inView]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(''), 2600);
    return () => clearTimeout(timer);
  }, [notice]);

  // Keep real links for sharing, new tabs and first paint. Intercept only
  // normal in-page course navigation after the published graph is ready.
  const navigate = useEffectEvent((e: MouseEvent) => {
    if (!graph) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const a = e.target instanceof Element ? e.target.closest('a') : null;
    if (!a || a.target || a.origin !== location.origin || a.hasAttribute('download')) return;
    // Stay in the same document when leaving a course dialog for home.
    // A full navigation discards the playing audio and its playback permission.
    if (a.getAttribute('href') === '/') {
      e.preventDefault();
      if (ui.dialog) ui.onClose();
      requestAnimationFrame(() => jump('top'));
      return;
    }
    if (a.pathname !== '/map/') return;
    const params = new URLSearchParams(a.search);
    if (needsWorkbench(params)) return;
    e.preventDefault();
    const view = params.get('study');
    const journey = params.get('journey');
    if (view && Object.hasOwn(views, view)) ui.onOpen(view as StudyView);
    else if (journey) ui.onStart(journey, Number(params.get('step') ?? 1) - 1);
    else {
      if (ui.session) ui.onExit();
      setFocus(resolve(graph, params) ?? '');
      container.current!.focus({ preventScroll: true });
      scroll();
    }
  });
  // The mobile menu closes during the same click. Keep the document listener
  // attached across that render so the link still uses the live course view.
  useEffect(() => {
    document.addEventListener('click', navigate);
    return () => document.removeEventListener('click', navigate);
  }, []);
  async function share() {
    const href = new URL(url, location.href).href;
    try {
      await navigator.clipboard.writeText(href);
      notify('已复制当前知识点链接');
    } catch {
      window.prompt('复制当前知识点链接', href);
    }
  }
  const nav = { Assistant: AskKimi, study: ui.study, onVisit: ui.onVisit };
  const paused = motion.still || !!ui.dialog || !!detail;
  const select = (i: number) => {
    if (nodes[i]) setFocus(nodes[i].id);
  };
  const peek = (direction: number) => select((index + direction + nodes.length) % nodes.length);
  const jump = (id: string) => {
    const el = document.getElementById(id)!;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ behavior: motion.still ? 'instant' : 'smooth' });
  };
  return (
    <section
      id="atlas"
      ref={container}
      tabIndex={-1}
      data-map={lens}
      aria-label="知识星图"
      style={{ '--lens': 'var(--atlas-lens-' + lens + ')' } as CSSProperties}
      className={s.atlas + ' ' + reading.scope}
    >
      <header className={s.bar}>
        <button className={s.home} onClick={() => jump('top')}>
          <ArrowUp size={17} />
          首页
        </button>
        <nav aria-label="三张活地图">
          {maps.map((key) => (
            <button key={key} aria-pressed={lens === key} onClick={() => setFocus(saved.current[key])}>
              {lenses[key].name}
              <em>{lenses[key].en}</em>
            </button>
          ))}
        </nav>
        <div>
          <button
            aria-label="全局搜索"
            title="全局搜索 ⌘ K"
            disabled={!graph}
            onClick={() => ui.onOpen('search')}
          >
            <Search size={19} />
          </button>
          <button aria-label="复制链接" title="复制链接" disabled={!graph} onClick={share}>
            <Link2 size={19} />
          </button>
          <MusicButton />
          <MotionButton {...motion} />
        </div>
      </header>
      <div className={s.tools}>{ui.tools}</div>
      <div className={s.space}>
        {selected && nodes.length ? (
          <OrbitStage
            nodes={nodes}
            index={index}
            paused={paused}
            select={select}
            read={(id) => ui.onVisit({ kind: 'node', id })}
          />
        ) : (
          <div role="status">{failed ? <a href={url}>图谱暂不可用，重新加载</a> : '正在载入知识星图…'}</div>
        )}
      </div>
      <footer className={s.dock}>
        <div className={s.links}>
          <a href={url + '&view=graph'} title="拖动星空，缩放查看知识星与星座连线">
            <Network size={16} />
            关系图谱
          </a>
          <button data-study-entry="journeys" disabled={!graph} onClick={() => ui.onOpen('journeys')}>
            <Compass size={17} />
            学习路线
          </button>
        </div>
        <div className={s.pager}>
          <button aria-label="上一个知识点" onClick={() => peek(-1)}>
            <ArrowLeft size={20} />
          </button>
          <div aria-live="polite" aria-atomic="true">
            <span className={s.sr}>{selected?.title}</span>
            <b>{String(index + 1).padStart(2, '0')}</b> / {nodes.length}
            <small>拖动旋转 · 点卡片阅读</small>
          </div>
          <button aria-label="下一个知识点" onClick={() => peek(1)}>
            <ArrowRight size={20} />
          </button>
        </div>
        <button onClick={() => jump('lab')}>
          实验室 <ArrowDown size={17} />
        </button>
      </footer>
      {notice && (
        <span role="status" className={s.notice}>
          {notice}
        </span>
      )}
      {detail && selected && !ui.dialog && (
        <Reader
          title={relation?.label ?? selected.title}
          key={relation?.id ?? selected.id}
          close={() => setDetail(undefined)}
          paused={motion.still}
        >
          {relation ? (
            <RelationReader edge={ui.study.edgeById.get(relation.id) ?? relation} {...nav} />
          ) : (
            <>
              <KnowledgeReader node={selected} {...nav} onCompare={() => ui.onCompare(selected.id)} />
              <Section title="直接关联">
                <Nodes ids={[...ui.study.neighbors(selected.id)]} {...nav} />
              </Section>
            </>
          )}
        </Reader>
      )}
    </section>
  );
}
