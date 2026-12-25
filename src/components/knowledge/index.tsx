'use client';
import { AskKimi } from '../kimi/AskKimi';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, House, Maximize2 } from 'lucide-react';
import { PointerLight } from '../research/PointerLight';
import { useMotion } from '../visual/ObservatoryFrame';
import { MusicButton } from '../visual/MusicButton';
import type { CourseContext } from '../course-interfaces';
import { createStudy, type Visit, type Study } from '../research/study';
import { KnowledgeReader, RelationReader, Nodes, Section } from './Readers';
import styles from '../research/study.module.css';

export { KnowledgeReader, RelationReader, Source } from './Readers';
type Props = CourseContext & {
  allowKimi?: boolean;
  study?: Study;
  onCompare: (id: string) => void;
  onVisit: (v: Visit) => void;
};

function ReadingIndex({ container }: { container: React.RefObject<HTMLDialogElement | null> }) {
  const [chapters, setChapters] = useState<HTMLElement[]>([]);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const el = container.current!;
    const sections = Array.from(el.querySelectorAll<HTMLElement>('article [data-reading-section]'));
    setChapters(sections);
    const update = () => {
      const line = el.getBoundingClientRect().top + Math.min(el.clientHeight / 3, 165);
      const i = sections.findIndex((section) => section.getBoundingClientRect().top > line);
      const atEnd = el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      setActive(atEnd || i < 0 ? sections.length - 1 : Math.max(0, i - 1));
    };
    const frame = requestAnimationFrame(update);
    el.addEventListener('scroll', update, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('scroll', update);
    };
  }, [container]);
  return (
    <nav aria-label="阅读目录" className={styles.chapters}>
      {chapters.map((el, i) => (
        <button
          key={i}
          aria-current={active === i ? 'location' : undefined}
          onClick={() => {
            el.scrollIntoView({ block: 'start' });
            el.tabIndex = -1;
            el.focus({ preventScroll: true });
          }}
        >
          {el.dataset.readingSection}
        </button>
      ))}
    </nav>
  );
}

// ReadingPanel owns the mobile dialog, panel offsets, history stack and navigation.
// Desktop enlargement opens above that panel without resizing the underlying canvas.
export function KnowledgeCard({ allowKimi, graph, selected, relation, onCompare, onVisit, onLocate, study }: Props) {
  const data = useMemo(() => study ?? createStudy(graph), [graph, study]);
  const [full, setFull] = useState(false);
  const motion = useMotion();
  const dialog = useRef<HTMLDialogElement>(null);
  const scroll = useRef(new Map<string, number>());
  const key = (relation ? 'edge:' : 'node:') + (relation?.id || selected?.id);
  useEffect(() => {
    if (!full) return;
    const el = dialog.current!;
    el.showModal();
    el.scrollTop = scroll.current.get(key) ?? 0;
    return () => el.close();
  }, [full, key]);
  if (!selected && !relation) return <p>选择一个节点或关系连线开始阅读。</p>;
  const nav = {
    Assistant: allowKimi ? AskKimi : undefined,
    study: data,
    onVisit: (v: Visit) => {
      setFull(false);
      if (v.kind === 'node') onLocate(v.id);
      else onVisit(v);
    },
  };
  const content = relation ? (
    <RelationReader edge={relation} {...nav} />
  ) : (
    <KnowledgeReader
      node={selected!}
      {...nav}
      onCompare={() => {
        setFull(false);
        onCompare(selected!.id);
      }}
    />
  );
  return (
    <div className={styles.reader} id="knowledge-body">
      <PointerLight mode="reading" paused={motion.still || full} />
      <button className={styles.enlarge} onClick={() => setFull(true)}>
        <Maximize2 size={15} /> 全屏阅读
      </button>
      {content}
      {full && (
        <dialog
          ref={dialog}
          className={styles.full}
          aria-label="全屏阅读"
          onCancel={() => setFull(false)}
          onScroll={(e) => scroll.current.set(key, e.currentTarget.scrollTop)}
        >
          <PointerLight mode="reading" paused={motion.still} />
          <header>
            <button onClick={() => setFull(false)}>
              <ArrowLeft size={16} />
              返回侧栏
            </button>
            <span>{relation?.label ?? selected?.title}</span>
            <a href="/" aria-label="返回首页">
              <House size={16} aria-hidden="true" /> 首页
            </a>
            <MusicButton />
          </header>
          <div className={styles.paper}>
            <ReadingIndex container={dialog} key={key} />

            <article>
              {!relation && (
                <>
                  <small>
                    {selected?.kind}
                  </small>
                  <h2>{selected?.title}</h2>
                </>
              )}
              {content}
              {!relation && selected && (
                <Section title="直接关联">
                  <Nodes {...nav} ids={[...data.neighbors(selected.id)]} />
                </Section>
              )}
            </article>
          </div>
        </dialog>
      )}
    </div>
  );
}
export default KnowledgeCard;
