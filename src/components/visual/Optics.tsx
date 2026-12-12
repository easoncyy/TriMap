'use client';
import { useContext, useId, useLayoutEffect, useRef, type CSSProperties } from 'react';
import {
  Handle,
  Position,
  useStore,
  type NodeProps,
  type EdgeProps,
  type ReactFlowState,
} from '@xyflow/react';
import BaseRay from '../SpectralEdge';
import { materialOf, traceRays, type Material } from './spectrum';
import { AddedNodes } from './ObservatoryFrame';
import css from './map.module.css';
export { RoutingMirror } from '../OpticalNodes';

export function Crystal({ material, selected = false }: { material: Material; selected?: boolean }) {
  const uid = useId().replace(/[^a-z0-9]/gi, '');
  const glass = 'url(#' + uid + ')';
  return (
    <svg
      viewBox="0 0 120 120"
      width="100%"
      height="100%"
      aria-hidden="true"
      className={css.crystal}
      data-material={material}
    >
      <defs>
        <linearGradient id={uid} x2=".82" y2="1">
          <stop stopColor="#f7ffff" />
          <stop offset=".33" stopColor="currentColor" stopOpacity=".78" />
          <stop offset=".62" stopColor="currentColor" stopOpacity=".14" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".84" />
        </linearGradient>
      </defs>
      {selected && (
        <g stroke="currentColor" fill="none" strokeWidth="2">
          <circle cx="60" cy="60" r="57" strokeDasharray="60 29.535" transform="rotate(15 60 60)" />
          <path d="M60 -3V8M60 112V123M-3 60H8M112 60H123" strokeWidth="3" />
        </g>
      )}
      <g stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" fill={glass}>
        {material === 'source' ? (
          <>
            <circle cx="60" cy="60" r="47" fill="#101b24" strokeDasharray="2 4" />
            <circle cx="60" cy="60" r="39" fill="none" />
            <path d="M60 22 93 82 29 82Z" stroke="#fff2c3" />
            <path d="M60 22V64L29 82M60 64 93 82" fill="none" />
            <circle cx="60" cy="64" r="7" fill="#fffcde" />
          </>
        ) : material === 'paper' ? (
          <>
            <path d="M24 31 78 13 97 84 43 105 39 102 20 32Z" />
            <path d="M24 31 43 105M38 42 72 30M41 54 75 42M45 67 64 60" stroke="#edfbff" />
          </>
        ) : material === 'dataset' ? (
          [22, 0, -22].map((y) => (
            <path key={y} transform={'translate(0 ' + y + ')'} d="M12 58 60 37 108 58 108 65 60 87 12 65Z" />
          ))
        ) : material === 'question' ? (
          <>
            <circle cx="60" cy="60" r="36" stroke={glass} strokeWidth="12" fill="#081420" />
            <circle cx="60" cy="60" r="47" fill="none" strokeDasharray="80 18" />
          </>
        ) : material === 'experiment' ? (
          <>
            <circle cx="60" cy="60" r="44" strokeDasharray="3 10.82" strokeWidth="12" fill="#0a1720" />
            <circle cx="60" cy="60" r="32" />
            <path d="M60 60 82 32" stroke="white" strokeWidth="5" />
          </>
        ) : (
          <g className="crystal-fallback">
            <path d="M54 8 17 82 62 106 103 74Z" />
            <path d="M54 8 62 106 103 74Z" fill="#0a1e37a8" />
            <path d="M17 82 47 64 103 74 62 106Z" fill="currentColor" fillOpacity=".3" />
            <path d="M54 8 62 106M54 8 17 82" stroke="white" fill="none" />
          </g>
        )}
      </g>
    </svg>
  );
}

// Desktop glass comes from GraphCanvas. The same faceted silhouette remains
// visible during drag, on touch screens and without WebGL.
function PrismGlass({ selected }: { selected: boolean }) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  return <>
    <svg aria-hidden="true" viewBox="0 0 120 120" width="100%" height="100%">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2=".86" y2="1">
          <stop stopColor="#f8ffff" />
          <stop offset=".44" stopColor="var(--node-color)" stopOpacity=".86" />
          <stop offset=".53" stopColor="#e3f9ff" stopOpacity=".95" />
          <stop offset="1" stopColor="var(--node-color)" stopOpacity=".54" />
        </linearGradient>
      </defs>
      <g className="crystal-fallback">
        <path fill={`url(#${id})`} d="M57 7 16 78 60 107 102 76Z" />
        <path fill="#162446" opacity=".62" d="M57 7 102 76 60 107Z" />
        <path fill="#fff3ed" opacity=".65" d="M57 7 16 78 44 59Z" />
        <path fill="var(--node-color)" opacity=".47" d="M16 78 44 59 102 76 60 107Z" />
        <path fill="#fff" opacity=".22" d="M44 59 60 107 16 78Z" />
        <polyline points="16,78 57,7 102,76 60,107 16,78 60,68 102,76" stroke="#e7faff" strokeWidth="1.5" fill="none" opacity=".74" />
        <line x1="57" y1="7" x2="60" y2="107" stroke="white" opacity=".75" />
      </g>
      {selected && <g fill="none" stroke="var(--atlas-source-gold)" strokeWidth="1.8">
        <circle cx="60" cy="60" r="56" opacity=".74" strokeDasharray="26 62" transform="rotate(-13 60 60)"/>
        <ellipse cx="60" cy="66" rx="58" ry="18" transform="rotate(-22 60 66)" strokeWidth="1.35" opacity=".92"/>
        <circle cx="8" cy="82" r="2.5" fill="white"/>
      </g>}
    </svg>
    {selected && <><i className="facet-sheen" /><i className="satellite-plane"><i className="satellite-turn" /></i></>}
  </>;
}

export function KnowledgePrism({ id, data, selected }: NodeProps) {
  const added = useContext(AddedNodes)?.has(id);
  const level = useStore((state) => scene(state).levels.get(id));
  const root = !!data.lightSource;
  const material = materialOf(id === 'experiment' ? '实验' : String(data.kind), root);
  return (
    <div
      className={
        'knowledge-node optical-node ' + (selected ? 'selected ' : '') + (root ? 'light-source' : '')
      }
      data-lens={String(data.lens)}
      data-added={added || undefined}
      data-form={material}
      data-level={level}
      style={{ '--node-color': String(data.color), '--orbit-delay': '-2s' } as CSSProperties}
    >
      <Handle type="target" position={Position.Left} />
      <div
        className="prism-shape"
        aria-hidden="true"
        style={{ transform: 'scale(' + Number(data.orbitScale ?? 1) + ')' }}
      >
        <PrismGlass selected={selected || root} />
      </div>
      <div className="graph-label">
        <strong>{String(data.title)}</strong>
        <span className="node-kind">
          {root ? '光源' : String(data.kind)} · {String(data.dimension)}
          {data.contextAnchor ? ' · 探索锚点' : ''}
        </span>
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

// One walk per immutable flow snapshot, shared by all rendered segments.
const paths = new WeakMap<
  ReactFlowState['nodes'],
  {
    edges: ReactFlowState['edges'];
    ranks: Map<string, number>;
    backward: Set<string>;
    levels: Map<string, string>;
    main: Set<string>;
  }
>();
function scene(state: ReactFlowState) {
  const { edges, nodes } = state;
  const cached = paths.get(nodes);
  if (cached?.edges === edges) return cached;
  const root = nodes.find((n) => n.data.lightSource)?.id;
  const focus = nodes.find((n) => n.selected)?.id;
  const ranks = traceRays(edges, root, focus);
  const levels = new Map<string, string>(),
    main = new Set<string>();
  const mirrors = new Set<string>(),
    degree = new Map<string, number>();
  for (const e of edges) {
    if (e.source === focus || e.target === focus) mirrors.add(e.source === focus ? e.target : e.source);
    for (const id of [e.source, e.target]) degree.set(id, (degree.get(id) ?? 0) + 1);
  }
  for (const [id, n] of degree) if (n >= 3) levels.set(id, 'cluster');
  for (const e of edges) {
    if (ranks.has(e.id) || mirrors.has(e.source) || mirrors.has(e.target)) {
      main.add(e.id);
      levels.set(e.source, 'near');
      levels.set(e.target, 'near');
    }
  }
  const backward = new Set<string>();
  const byId = new Map(edges.map((e) => [e.id, e]));
  let cursor = root;
  for (const id of ranks.keys()) {
    const segment = byId.get(id)!;
    if (segment.target === cursor) backward.add(id);
    cursor = segment.source === cursor ? segment.target : segment.source;
  }
  const result = { edges, ranks, levels, main, backward };
  paths.set(nodes, result);
  return result;
}
export function SpectralEdge(props: EdgeProps) {
  const step = useStore((state) => scene(state).ranks.get(props.id));
  const main = useStore((state) => scene(state).main.has(props.id));
  const backward = useStore((state) => scene(state).backward.has(props.id));
  const group = useRef<SVGGElement>(null);
  useLayoutEffect(() => {
    if (step === undefined || !group.current) return;
    const ray = group.current.querySelector<SVGPathElement>('.react-flow__edge-path');
    if (!ray) return;
    ray.setAttribute('pathLength', '1');
    return () => ray.removeAttribute('pathLength');
  }, [step]);
  return (
    <g
      ref={group}
      className={step === undefined ? undefined : css.trace}
      data-frontier={props.target.startsWith('frontier:') || undefined}
      data-main={main}
      data-phase={step}
      data-backward={backward || undefined}
      style={{ animationDelay: Math.min(step ?? 0, 16) * 110 + 'ms' }}
    >
      <BaseRay {...props} />
    </g>
  );
}
export default SpectralEdge;
