'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createStudy,
  identity,
  readProgress,
  views,
  type Pair,
  type StudyView,
  type Visit,
} from '../research/study';
import type { Published, StudyGraph } from '../research/catalog';

type Actions = {
  onStep: (journeyId: string, stepId: string) => void;
  focus: (id: string, edge?: string) => void;
  enter: () => void;
  leave: () => void;
  notify: (message: string) => void;
  blocked: boolean;
  journeyId?: string;
  stepId?: string;
};
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Allow in-memory exploration. */
  }
}
export function setStudyURL(id?: string, index = 0) {
  const url = new URL(location.href);
  for (const key of ['journey', 'step', 'study']) url.searchParams.delete(key);
  if (id) {
    url.searchParams.set('journey', id);
    url.searchParams.set('step', String(index + 1));
  }
  history.replaceState(history.state, '', url);
}

export function useStudy(
  atlas: string,
  graph: StudyGraph | null,
  versions: Published[] | undefined,
  actions: Actions,
) {
  const study = useMemo(
    () => createStudy(graph ?? { nodes: [], relations: [] }, versions),
    [graph, versions],
  );
  const [dialog, setDialog] = useState<{ view: StudyView; target?: Visit }>();
  const [chosen, onPair] = useState<Pair>(['', '']);
  const pair = chosen.map((id) => (study.byId.has(id) ? id : '')) as Pair;
  const [recent, setRecent] = useState<string[]>([]);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [session, setSession] = useState<{ id: string; index: number }>();
  const [region, setRegion] = useState<string[]>([]);
  const journey = study.journeys.find((j) => j.id === session?.id);
  const prefix = 'trimap:study:v1:' + atlas + ':';
  function onOpen(view: StudyView, target?: Visit) {
    setDialog({ view, target });
  }
  function onClose() {
    setDialog(undefined);
  }
  function remember(v: Visit) {
    const key = identity(v);
    const next = [key, ...recent.filter((k) => k !== key)].slice(0, 12);
    setRecent(next);
    write(prefix + 'recent', next);
  }
  function onStart(id: string, index: number, previous = progress) {
    const route = study.journeys.find((j) => j.id === id || j.id === 'journey-' + id);
    if (!route || !Number.isInteger(index) || index < 0 || index > route.steps.length) {
      actions.notify('学习链接无效，或当前图谱缺少路线所需的知识与关系。');
      setStudyURL();
      onOpen('journeys');
      return;
    }
    if (!session) actions.enter();
    if (!session) remember({ kind: 'journey', id: route.id });
    setRegion([]);
    setSession({ id: route.id, index });
    setStudyURL(route.id, index);
    const next = { ...previous, [route.id]: index };
    write(prefix + 'progress', next);
    setProgress(next);
    onClose();
    const station = route.steps[Math.min(index, route.steps.length - 1)];
    actions.onStep(route.id, station.id);
    if (!session)
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>('[data-journey]')?.focus({ preventScroll: true }),
      );
  }
  function onExit() {
    setSession(undefined);
    setStudyURL();
    actions.leave();
    requestAnimationFrame(() =>
      document
        .querySelector<HTMLButtonElement>('[data-study-entry=journeys]')
        ?.focus({ preventScroll: true }),
    );
  }
  function resetStudy() {
    setSession(undefined);
    setRegion([]);
    setDialog(undefined);
    onPair(['', '']);
    setRecent([]);
    setProgress({});
    setStudyURL();
  }
  function onVisit(v: Visit, area: string[] = []) {
    if (v.kind !== 'journey') remember(v);
    const { kind, id } = v;
    const edge = kind === 'relation' ? study.edgeById.get(id) : undefined;
    if (kind === 'node' || kind === 'relation') {
      const nodeId = edge?.source ?? id;
      if (!study.byId.has(nodeId)) return;
      setRegion(area);
      onClose();
      actions.focus(nodeId, edge?.id);
    } else if (kind === 'journey') {
      const n = progress[id] ?? 0;
      onStart(id, n === study.journeys.find((j) => j.id === id)?.steps.length ? 0 : n);
    } else onOpen(kind === 'experiment' ? 'lab' : 'research', { kind, id });
  }
  function onCompare(id: string) {
    if (!pair.includes(id)) onPair(!pair[0] ? [id, pair[1]] : [pair[0], id]);
    onOpen('compare');
  }
  const initialized = useRef('');
  useEffect(() => {
    if (!graph) {
      initialized.current = '';
      return;
    }
    if (initialized.current === atlas) return;
    initialized.current = atlas;
    const saved = readProgress(read(prefix + 'progress'), study.journeys);
    setProgress(saved);
    try {
      const keys = JSON.parse(read(prefix + 'recent') || '[]');
      if (Array.isArray(keys))
        setRecent(keys.filter((k) => study.entries.some((e) => identity(e) === k)).slice(0, 12));
    } catch {
      /* Ignore malformed history. */
    }
    const p = new URLSearchParams(location.search),
      id = actions.journeyId ?? p.get('journey'),
      view = p.get('study');
    if (id) {
      const step = actions.stepId ?? p.get('step');
      const route = study.journeys.find((j) => j.id === id || j.id === 'journey-' + id);
      const index = step?.startsWith('step-')
        ? (route?.steps.findIndex((s) => s.id === step) ?? -1)
        : Number(step ?? 1) - 1;
      onStart(id, index, saved);
    } else if (view && Object.hasOwn(views, view)) {
      onOpen(view as StudyView);
      setStudyURL();
    }
  }, [graph, atlas, study]);
  useEffect(() => {
    if (graph && session && (!journey || session.index > journey.steps.length)) {
      onExit();
      actions.notify('路线内容已改变，已返回自由探索。');
    }
  }, [graph, session, journey]);
  useEffect(() => {
    if (!graph || actions.blocked) return;
    const shortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k' && !e.isComposing) {
        e.preventDefault();
        onOpen('search');
        document.querySelector<HTMLInputElement>('#study-search')?.focus();
      }
    };
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, [graph, actions.blocked]);
  const highlight = useMemo(() => {
    if (journey)
      return {
        nodes: journey.steps.map((s) => s.nodeId),
        edges: journey.steps.flatMap((s) => (s.edge ? [s.edge.id] : [])),
      };
    if (region.length)
      return {
        nodes: region,
        edges: study.edges
          .filter((e) => region.includes(e.source) && region.includes(e.target))
          .map((e) => e.id),
      };
  }, [journey, region, study]);
  return {
    study,
    dialog,
    session,
    journey,
    highlight,
    onOpen,
    onClose,
    onStart,
    onExit,
    onVisit,
    onCompare,
    remember,
    resetStudy,
    clearRegion: () => setRegion([]),
    onPair,
    pair,
    recent,
    progress,
  };
}
