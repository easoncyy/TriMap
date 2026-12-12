import type { KnowledgeNode, Lens, Relation } from './model.ts';
import type { ExplorationState } from './exploration.ts';
import { course } from './course.ts';

export const mapKeys = ['view', 'atlas', 'lens', 'focus', 'root', 'mode', 'edge', 'all', 'journey', 'step', 'study'];
export const targetAtlas = (params: URLSearchParams) => params.get('atlas') || course.id;

// Shared and personal atlases, editing and exact optical links retain the original canvas.
export function needsWorkbench(params: URLSearchParams) {
  return targetAtlas(params) !== course.id || params.get('view') === 'graph'
    || ['edge', 'root', 'mode', 'all'].some(key => params.has(key));
}

export function resolveMap(
  params: URLSearchParams,
  saved: ExplorationState,
  nodes: KnowledgeNode[],
  edges: Relation[],
) {
  const requested = params.get('lens');
  const explicit = nodes.find((n) => n.id === params.get('focus'));
  const lens: Lens =
    requested === 'domain' || requested === 'ecology' || requested === 'cognition'
      ? requested
      : (explicit?.lens ?? saved.lens);
  const mode = params.get('mode');
  const prismMode: ExplorationState['prismMode'] =
    mode === 'refraction' || mode === 'dispersion'
      ? mode
      : requested || explicit
        ? 'dispersion'
        : saved.prismMode;
  const inLens = nodes.filter((n) => n.lens === lens);
  const root =
    inLens.find((n) => n.id === params.get('root')) ??
    inLens.find((n) => n.id === saved.roots[lens]) ??
    inLens[0];
  const candidate = explicit ?? nodes.find((n) => n.id === saved.focus);
  const focus =
    candidate && (candidate.lens === lens || prismMode === 'refraction') ? candidate.id : (root?.id ?? '');
  const edge = edges.find((e) => e.id === params.get('edge'))?.id ?? null;
  return {
    state: {
      ...saved,
      lens,
      focus,
      prismMode,
      roots: root ? { ...saved.roots, [lens]: root.id } : saved.roots,
    },
    edge,
    all: params.get('all') === '1',
  };
}

type ShareView = {
  atlas: string;
  lens: Lens;
  focus: string;
  root: string;
  mode: ExplorationState['prismMode'];
  edge: string | null;
  all: boolean;
  study?: 'search' | 'journeys' | 'compare' | 'lab' | 'research';
};
// Only public navigation state travels in a link. Never copy arbitrary query parameters.
export function mapLink(current: string, view: ShareView) {
  const source = new URL(current);
  const url = new URL('/map/', source);
  for (const [key, value] of Object.entries(view)) {
    if (value) url.searchParams.set(key, value === true ? '1' : value);
  }
  if (targetAtlas(source.searchParams) === view.atlas) {
    for (const key of ['journey', 'step']) {
      const value = source.searchParams.get(key);
      if (value) url.searchParams.set(key, value);
    }
  }
  return url.href;
}
