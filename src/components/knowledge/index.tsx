'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CourseContext } from '../course-interfaces';
import { createStudy, type Visit, type Study } from '../research/study';
import { KnowledgeReader, RelationReader, Nodes, Section } from './Readers';
import styles from '../research/study.module.css';

export { KnowledgeReader, RelationReader, Source } from './Readers';
type Props = CourseContext & {
  study?: Study;
  onCompare: (id: string) => void;
  onVisit: (v: Visit) => void;
};

// ReadingPanel owns the mobile dialog, panel offsets, history stack and navigation.
// Desktop enlargement opens above that panel without resizing the underlying canvas.
export function KnowledgeCard({ graph, selected, relation, onCompare, onVisit, onLocate, study }: Props) {
  const data = useMemo(() => study ?? createStudy(graph), [graph, study]);
  const [full, setFull] = useState(false);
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
  if (!selected && !relation) return <p>选择一个节点或关系镜开始阅读。</p>;
  const nav = {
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
      <button className={styles.enlarge} onClick={() => setFull(true)}>
        全屏阅读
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
          <div>
            <button onClick={() => setFull(false)}>返回侧栏</button>
          </div>
          <article>
            {!relation && (
              <>
                <small>
                  {selected?.kind} · {selected?.status}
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
        </dialog>
      )}
    </div>
  );
}
export default KnowledgeCard;
