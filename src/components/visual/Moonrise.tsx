'use client';

import { useEffect, useRef } from 'react';
import { moonrise } from './moonrise-field';
import s from './observatory.module.css';

const duration = 2420;

export function Moonrise({ paused }: { paused: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const veil = layer.current!;
    if (veil.hidden) return;
    if (paused || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      veil.hidden = true;
      return;
    }
    const hero = veil.parentElement!;
    const moon = hero.querySelector<HTMLElement>('[data-lunar="hero"]')!;
    let frame = 0,
      started = 0,
      last = 0;
    let painter: ReturnType<typeof moonrise>;
    const canvas = document.createElement('canvas');
    let x = 0,
      y = 0,
      energy = 0;
    let bounds: DOMRect;
    function move(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || !bounds) return;
      x = (event.clientX - bounds.left) / bounds.width;
      y = (event.pageY - bounds.top) / bounds.height;
      energy = 1;
    }
    function measure() {
      bounds = veil.getBoundingClientRect();
      const globe = moon.getBoundingClientRect();
      if (bounds.width && bounds.height && globe.width) {
        painter?.resize(
          bounds.width,
          bounds.height,
          globe.width / 2,
          globe.left + globe.width / 2 - bounds.left,
          globe.top + globe.height / 2 - bounds.top,
        );
      }
      bounds.y += window.scrollY;
    }
    const resize = new ResizeObserver(measure);
    const viewport = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) finish();
    });
    function dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      viewport.disconnect();
      hero.removeEventListener('pointermove', move);
      canvas.removeEventListener('webglcontextlost', finish);
      painter?.destroy();
      painter = undefined;
      canvas.remove();
    }
    function finish() {
      veil.hidden = true;
      dispose();
    }
    function draw(now: number) {
      if (!started) {
        if (hero.getBoundingClientRect().bottom <= 0) {
          finish();
          return;
        }
        painter = moonrise(canvas);
        if (painter) {
          veil.appendChild(canvas);
          canvas.addEventListener('webglcontextlost', finish);
          measure();
          resize.observe(veil);
          resize.observe(moon);
          hero.addEventListener('pointermove', move, { passive: true });
        } else veil.setAttribute('data-fallback', '');
        started = last = now;
      }
      const t = (now - started) / duration;
      if (t >= 1) {
        finish();
        return;
      }
      energy *= Math.exp(-(now - last) * 0.003);
      last = now;
      painter?.draw(t, x, y, energy);
      frame = requestAnimationFrame(draw);
    }
    viewport.observe(veil);
    frame = requestAnimationFrame(draw);
    return dispose;
  }, [paused]);
  return <div className={s.dawn} ref={layer} aria-hidden="true" />;
}
