'use client';
import { useMemo, type ComponentType } from 'react';
import { Compass, FlaskConical, Library, Search } from 'lucide-react';
import type { JourneyProps, LaboratoryProps } from '../course-interfaces';
import type { Published } from '../research/catalog';
import type { Navigation } from '../knowledge/Readers';
import { StudyDialog } from '../research/StudyDialog';
import { JourneyBar } from './JourneyBar';
import { useStudy } from './useStudy';
import styles from '../research/study.module.css';

export { JourneyBar, useStudy };
export type CourseOptions = Omit<JourneyProps, 'graph'> & {
  graph: JourneyProps['graph'] | null;
  atlasId: string;
  versions?: Published[];
  blocked?: boolean;
  renderArchive?: (visit: Navigation['onVisit']) => React.ReactNode;
  Laboratory?: ComponentType<LaboratoryProps>;
  onEnter: () => void;
  onExit: () => void;
  onRelation: (id: string) => void;
  notify: (message: string) => void;
};

export function useCourseInteractions(options: CourseOptions) {
  const { atlasId, graph, versions, onEnter, onExit, onLocate, onRelation, onStep, blocked, notify } =
    options;
  const controller = useStudy(atlasId, graph, versions, {
    journeyId: options.journeyId,
    stepId: options.stepId,
    onStep,
    enter: onEnter,
    leave: onExit,
    blocked: !!blocked,
    notify,
    focus(id, edge) {
      if (edge) onRelation(edge);
      else onLocate(id);
    },
  });
  const { onVisit, study, session, journey, highlight, onOpen } = controller;
  const controls = (
    <div className={styles.controls}>
      <button disabled={blocked} data-study-entry="journeys" onClick={() => onOpen('journeys')}>
        <Compass size={16} />
        学习路线
      </button>
      {options.Laboratory && (
        <button disabled={blocked} data-study-entry="lab" onClick={() => onOpen('lab')}>
          <FlaskConical size={16} />
          实验室
        </button>
      )}
      {options.renderArchive && (
        <button
          disabled={blocked}
          data-study-entry="research"
          aria-label="研究中心"
          onClick={() => onOpen('research')}
        >
          <Library size={16} />
          研究档案
        </button>
      )}
      <button
        disabled={blocked}
        data-study-entry="search"
        aria-label="全局搜索"
        aria-keyshortcuts="Meta+k Control+k"
        onClick={() => onOpen('search')}
      >
        <Search size={16} />
        <span>搜索</span>
      </button>
    </div>
  );
  const Lab = options.Laboratory;
  const tools = (
    <>
      {controller.dialog && (
        <StudyDialog
          {...controller}
          renderArchive={options.renderArchive}
          {...controller.dialog}
          renderLaboratory={
            Lab && graph
              ? (experimentId) => (
                  <Lab
                    graph={graph}
                    selected={options.selected}
                    relation={options.relation}
                    lens={options.lens}
                    experimentId={experimentId}
                    onLocate={(id) => onVisit({ kind: 'node', id })}
                  />
                )
              : undefined
          }
        />
      )}
      {journey && session && (
        <JourneyBar
          journey={journey}
          index={session.index}
          study={study}
          onVisit={onVisit}
          onStep={(i) => controller.onStart(journey.id, i)}
          onExit={controller.onExit}
        />
      )}
      {!journey && highlight && (
        <div className={styles.region}>
          关联区域 · {highlight.nodes.length} 个节点{' '}
          <button onClick={controller.clearRegion}>取消高亮</button>
        </div>
      )}
    </>
  );
  const spotlight = useMemo(() => {
    if (!highlight) return;
    const nodes = new Set(highlight.nodes),
      edges = new Set(highlight.edges);
    return {
      nodes,
      edges,
      nodeClass: (id: string) =>
        (
          id.startsWith('mirror:') || id.startsWith('frontier:')
            ? edges.has(id.slice(id.indexOf(':') + 1))
            : nodes.has(id)
        )
          ? styles.lit
          : styles.dim,
      edgeClass: (id: string) => (edges.has(id) ? styles.ray : styles.dim),
    };
  }, [highlight]);
  return {
    ...controller,
    controls,
    tools,
    spotlight,
    readerProps: { study, onVisit, onCompare: controller.onCompare },
  };
}
