import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import '../../app/globals.css';
import '../../app/optical.css';
import '../../app/typography.css';
import ObservatoryHome from './ObservatoryHome';
import ObservatoryFrame from './ObservatoryFrame';
import journeys from 'preview-journeys';
import history from 'preview-history';
import experiments from 'preview-experiments';

const params = new URLSearchParams(location.search),
  root = createRoot(document.getElementById('root'));
const lens = params.get('lens') || 'domain';

const leave = () => location.assign('/map/?atlas=g65');
const view = params.get('study');
async function render() {
  if (location.pathname.startsWith('/map') && !view && !params.has('journey')) {
    const { default: Atlas } = await import('../Atlas');
    root.render(
      <ObservatoryFrame lens={lens} reducedMotion={false}>
        <Atlas />
      </ObservatoryFrame>,
    );
    return;
  }
  const res = await fetch('/api/atlas?id=g65');
  if (!res.ok) {
    root.render(<ObservatoryHome />);
    return;
  }
  const { nodes, relations, research } = await res.json();
  const locate = (id) => {
    const target = nodes.find((node) => node.id === id);
    if (target) location.assign('/map/?atlas=g65&lens=' + target.lens + '&focus=' + encodeURIComponent(id));
  };
  const graph = {
    nodes,
    relations,
    research: {
      ...research,
      ...(!research?.journeys?.length && journeys.journeys ? journeys : {}),
      ...(!research?.history?.length && history.history
        ? { history: history.history, evidence: [...(research?.evidence ?? []), ...(history.evidence ?? [])] }
        : {}),
      ...(!research?.experiments?.length && experiments.experiments
        ? { experiments: experiments.experiments }
        : {}),
    },
  };

  const { ReadingSurface, MaterialKey, Timeline, ExperimentReport } = await import('./Reading');
  const surface = (title, body) => (
    <ReadingSurface title={title} lens={lens} reducedMotion={false}>
      {body}
    </ReadingSurface>
  );
  if (location.pathname === '/materials/') {
    root.render(surface('光学节点', <MaterialKey />));
    return;
  }
  if (view === 'lab' && HAS_LAB) {
    const { default: Laboratory } = await import('preview-lab');
    root.render(surface('', <Laboratory graph={graph} lens={lens} onLocate={locate} />));
    return;
  }
  if (HAS_STUDY) {
    const { useCourseInteractions } = await import('preview-study');
    const { KnowledgeCard } = await import('preview-knowledge');
    function Reader() {
      const [id, setId] = useState(params.get('focus') || 'task');
      const node = nodes.find((n) => n.id === id);
      const c = useCourseInteractions({
        atlasId: 'g65',
        graph,
        lens: node?.lens || lens,
        selected: node,
        onLocate: setId,
        onStep: (route, step) =>
          setId(c.study.journeys.find((j) => j.id === route)?.steps.find((s) => s.id === step)?.nodeId),
        onRelation: (edge) => location.assign('/map/?atlas=g65&edge=' + encodeURIComponent(edge)),
        onEnter: () => {},
        onExit: leave,
        notify: console.warn,
      });
      return surface(
        c.journey ? '' : node?.title,
        <>
          {c.tools}
          {c.journey && <h1>{node?.title}</h1>}
          <KnowledgeCard graph={graph} selected={node} lens={lens} {...c.readerProps} onLocate={setId} />
          <a href={'/map/?atlas=g65&lens=' + (node?.lens || lens) + '&focus=' + encodeURIComponent(id)}>
            在星图中定位 ↗
          </a>
        </>,
      );
    }
    root.render(<Reader />);
    return;
  }
  if (params.has('journey') || view === 'journeys') {
    const task = nodes.find((n) => n.id === 'task');
    if (task) {
      root.render(
        surface(
          task.title,
          <>
            <p>{task.summary}</p>
            <p>{task.body}</p>
            <a href="/map/?atlas=g65&focus=task">从桌面抓放开始 ↗</a>
          </>,
        ),
      );
      return;
    }
  }
  root.render(
    surface(
      '研究档案',
      <>
        <Timeline items={graph.research.history} onLocate={locate} />
        {graph.research.experiments.map((item) => (
          <ExperimentReport key={item.id} item={item} />
        ))}
        <p>此基线尚未接入学习组件。可先从桌面抓放开始。</p>
        <button onClick={leave}>打开知识星图</button>
      </>,
    ),
  );
}
render();
