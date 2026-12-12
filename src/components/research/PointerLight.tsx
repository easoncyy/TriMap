'use client';

import { useEffect, useRef } from 'react';
import type { StudyView } from './study';
import css from './light.module.css';

type Mode = StudyView | 'reading';

// Keep the optical layer separate from the scrollable text and interactive controls.
// The compositor moves one small texture. No animation loop runs between gestures.
export function PointerLight({ mode, paused }: { mode: Mode; paused: boolean }) {
  const layer = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (paused) return;
    const plane = layer.current!;
    const host = plane.parentElement!;
    const spot = plane.firstElementChild as HTMLElement;
    let frame = 0;
    let x = 0,
      y = 0;
    let rect: DOMRect | undefined;
    const draw = () => {
      frame = 0;
      rect ??= plane.getBoundingClientRect();
      const px = x - rect.left;
      const py = y - rect.top;
      // The research timeline follows its date rail. The reader tracks only the line.
      const left = mode === 'research' || mode === 'reading' ? 0 : px;
      spot.style.transform = 'translate3d(' + left + 'px,' + py + 'px,0)';
      if (mode === 'compare') {
        // Mirror the pointer around the gutter so both subjects remain in focus.
        (plane.lastElementChild as HTMLElement).style.transform =
          'translate3d(' + (rect.width - px) + 'px,' + py + 'px,0)';
      }
      plane.style.opacity = '1';
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      x = event.clientX;
      y = event.clientY;
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      rect = undefined;
      plane.style.opacity = '0';
    };
    host.addEventListener('pointermove', move, { passive: true });
    host.addEventListener('pointerleave', reset);
    host.addEventListener('pointercancel', reset);
    // The plane can move inside an independently scrolling sidebar.
    window.addEventListener('scroll', reset, true);
    window.addEventListener('resize', reset);
    return () => {
      reset();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', reset);
      host.removeEventListener('pointercancel', reset);
      window.removeEventListener('scroll', reset, true);
      window.removeEventListener('resize', reset);
    };
  }, [mode, paused]);

  return (
    <span className={css.plane} data-light={mode} ref={layer} aria-hidden="true">
      <i />
      {mode === 'compare' && <i />}
    </span>
  );
}
