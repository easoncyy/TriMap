import { Soundtrack } from './Soundtrack';
import { createRoot } from 'react-dom/client';
import ObservatoryHome from './ObservatoryHome';
import experiments from 'preview-experiments';
import { countPublished } from './metrics';

// Only the report catalogue is needed here. Keep the workspace and its fonts lazy.
const root = createRoot(document.getElementById('root'));
async function loadCounts(signal) {
  const response = await fetch('/api/atlas?id=g65', { signal });
  if (!response.ok) throw Error('Atlas unavailable');
  const graph = await response.json();
  if (!graph.research?.experiments?.length && experiments.experiments) {
    graph.research = { ...graph.research, experiments: experiments.experiments };
  }
  return countPublished(graph);
}
root.render(<Soundtrack><ObservatoryHome loadCounts={loadCounts} /></Soundtrack>);
