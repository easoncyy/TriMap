'use client';
import s from './observatory.module.css';

import { createContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pause, Play, Settings2 } from 'lucide-react';
import type { VisualProps } from '../course-interfaces';
import map from './map.module.css';
import reading from './reading.module.css';

export function Mark() {
  return (
    <svg
      viewBox="0 0 42 40"
      width="36"
      height="36"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 34 21 3 40 34H2Z" />
      <path d="M21 3 12 34M21 3 22 34M21 3 31 34" />
      <path d="m3 33 20-10 16 10" />
      <path stroke="#c7bbff" d="M12 34 21 3" />
      <path stroke="#91d9ff" d="M2 34 21 3" />
      <path stroke="#ffc2a7" d="M40 34 21 3" />
    </svg>
  );
}

export function useMotion(force = false) {
  const [paused, setPaused] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const q = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setQuiet(q.matches);
      setHidden(document.hidden);
    };
    sync();
    const readPause = () => {
      try {
        const v = localStorage.getItem('trimap-optical-sky');
        setPaused(v === 'paused');
      } catch {}
    };
    readPause();
    window.addEventListener('trimap-motion', readPause);
    q.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.removeEventListener('trimap-motion', readPause);
      q.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  return {
    still: paused || force || quiet || hidden,
    locked: quiet || force,
    toggle() {
      try {
        localStorage.setItem('trimap-optical-sky', paused ? 'running' : 'paused');
      } catch {}
      setPaused(!paused);
      window.dispatchEvent(new Event('trimap-motion'));
    },
  };
}
export function MotionButton({ still, locked, toggle }: ReturnType<typeof useMotion>) {
  const title = locked ? '已开启减少动态' : still ? '播放动效' : '暂停动效';
  return (
    <button
      className={s['motion-switch']}
      type="button"
      title={title}
      aria-label={title}
      disabled={locked}
      onClick={toggle}
    >
      {still ? <Play size={15} /> : <Pause size={15} />}
    </button>
  );
}

// Supply verified additions only. A revision's nodeIds may include edits.
export const AddedNodes = createContext<ReadonlySet<string> | undefined>(undefined);
export default function ObservatoryFrame({
  children,
  lens,
  reducedMotion,
  addedNodeIds,
}: VisualProps & { children: ReactNode; addedNodeIds?: ReadonlySet<string> }) {
  const [tools, setTools] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!tools) return;
    const panel = document.getElementById('atlas-options');
    if (trigger.current?.matches(':focus-visible')) {
      const first = Array.from(panel?.querySelectorAll('button') ?? []).find((button) => button.offsetWidth);
      first?.focus();
    }
    const dismiss = (event: Event) => {
      const target = event.target as HTMLElement;
      if (trigger.current?.contains(target)) return;
      if (!panel?.contains(target) || (event.type === 'click' && target.closest('button, a'))) {
        setTools(false);
      }
    };
    document.addEventListener('click', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('click', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [tools]);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return (
    <div
      className={[s['observatory-frame'], map.frame, reading.scope].join(' ')}
      data-lens={lens}
      data-still={reducedMotion || hidden || undefined}
      data-tools={tools}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && tools) {
          e.stopPropagation();
          setTools(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-controls="atlas-options"
        className={map.tools}
        onClick={() => setTools(!tools)}
        aria-expanded={tools}
        aria-label="图谱管理与分享"
        title="图谱管理与分享"
      >
        <Settings2 size={18} />
      </button>
      <AddedNodes.Provider value={addedNodeIds}>{children}</AddedNodes.Provider>
    </div>
  );
}
