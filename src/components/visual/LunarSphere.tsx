'use client';

import { useEffect, useRef } from 'react';
import { illuminate, type LunarRenderer } from './lunar-light';
import s from './LunarSphere.module.css';

type Props = {
  variant: 'hero' | 'map' | 'lab';
  paused: boolean;
  rotationRef?: { current: number };
};

const tau = 2 * Math.PI;
const fields = new Map<string, Promise<HTMLImageElement>>();
function loadFields(compact: boolean) {
  const src = compact ? '/visual/lunar-fields-small.webp' : '/visual/lunar-fields.webp';
  let pending = fields.get(src);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => {
        fields.delete(src);
        reject(new Error('Lunar texture unavailable'));
      };
      image.src = src;
    });
    fields.set(src, pending);
  }
  return pending;
}

export default function LunarSphere({ variant, paused, rotationRef }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const state = useRef({ paused, rotationRef, refresh: () => {} });
  useEffect(() => {
    Object.assign(state.current, { paused, rotationRef });
    state.current.refresh();
  }, [paused, rotationRef]);

  useEffect(() => {
    const root = element.current!;
    const controls = state.current;
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    const external = variant === 'map';
    const compact = navigator.hardwareConcurrency <= 2;
    let keyFocus = false;
    const still = () => controls.paused || quiet.matches || keyFocus;
    let active = false,
      disposed = false,
      loading = false,
      software = false;
    let camera: LunarRenderer | undefined;
    let frame = 0,
      last = 0,
      diameter = 0,
      scale = 0;
    let elapsed = 0,
      progress = variant === 'hero' && !still() ? 0 : 1;
    let turn = 0,
      velocity = 0,
      previousRotation = NaN;
    let pointer: number | undefined,
      previousX = 0,
      previousTime = 0;
    const sun = [0, 0, 0];

    function schedule() {
      if (active && !document.hidden && !disposed && camera && !frame) frame = requestAnimationFrame(render);
    }
    function refresh() {
      previousRotation = NaN;
      schedule();
    }
    function render(now: number) {
      frame = 0;
      if (disposed || !camera || !active || document.hidden) return;
      const stop = still(),
        rotation = controls.rotationRef?.current ?? 0;
      const moving =
        pointer !== undefined || Math.abs(velocity) > 0.01 || progress < 1 || rotation !== previousRotation;
      if (stop && !moving) {
        if (external) schedule();
        return;
      }
      const interval = software ? 65 : moving && !compact ? 12 : 32;
      if (now - last < interval) {
        schedule();
        return;
      }
      const dt = last ? Math.min((now - last) / 1000, 0.08) : 0;
      last = now;
      if (stop) {
        progress = 1;
        velocity = 0;
      } else {
        progress = Math.min(1, progress + dt / 2.04);
        if (pointer === undefined) {
          velocity *= Math.exp(-dt * 4.7);
          turn += velocity * dt;
          elapsed += dt;
        }
      }
      const extent = progress < 1 ? 1.44 : 1;
      if (scale !== extent) {
        scale = extent;
        root.toggleAttribute('data-forming', extent > 1);
        camera.resize(
          extent === 1 ? diameter : Math.min(software ? 220 : compact ? 360 : 640, diameter),
          extent,
        );
      }
      // Longitude and subsolar angle evolve independently. A drag rotates
      // the terrain and moves the terminator, without sliding the disc.
      const opening = (1 - progress) ** 3;
      const phase = -0.63 + elapsed * 0.139 + turn * 0.8 + rotation * 0.8 + opening * 1.45;
      const x = -0.93 * Math.cos(phase),
        y = -0.5 - 0.12 * Math.cos(phase),
        z = 0.18 + 0.64 * Math.sin(phase);
      const norm = 1 / Math.hypot(x, y, z);
      sun[0] = x * norm;
      sun[1] = y * norm;
      sun[2] = z * norm;
      const longitude = turn + rotation + elapsed * 0.07 - opening * 1.23;
      camera.draw(longitude, sun, progress);
      if (!external) {
        const degrees = String(Math.round(((((longitude / tau) % 1) + 1) % 1) * 360) % 360);
        if (root.getAttribute('aria-valuenow') !== degrees) {
          root.setAttribute('aria-valuenow', degrees);
          root.setAttribute('aria-valuetext', degrees + '°');
        }
      }
      previousRotation = rotation;
      if (!stop || external) schedule();
    }
    function resize() {
      const limit = software
        ? 320
        : compact
          ? 540
          : variant === 'hero'
            ? 1180
            : variant === 'lab'
              ? 550
              : 850;
      const size = Math.min(limit, Math.ceil(root.clientWidth * Math.min(2, devicePixelRatio)));
      if (size && size !== diameter) {
        diameter = size;
        scale = 0;
        refresh();
      }
    }
    async function mount() {
      if (disposed || loading || camera || !active || document.hidden) return;
      loading = true;
      try {
        const map = await loadFields(compact || innerWidth <= 620 || variant === 'lab');
        if (disposed || !active) return;
        let canvas = document.createElement('canvas');
        const gpu = software ? undefined : illuminate(canvas, map);
        if (gpu) {
          camera = gpu;
          canvas.addEventListener(
            'webglcontextlost',
            () => {
              if (disposed) return;
              camera = undefined;
              software = true;
              root.replaceChildren();
              void mount();
            },
            { once: true },
          );
        } else {
          software = true;
          const { projectMoon } = await import('./lunar-fallback');
          if (disposed || !active) return;
          canvas = document.createElement('canvas');
          camera = projectMoon(canvas, map);
        }
        root.removeAttribute('data-poster');
        root.replaceChildren(canvas);
        scale = 0;
        resize();
        refresh();
      } catch {
        root.setAttribute('data-poster', '');
      } finally {
        loading = false;
      }
    }
    function visibility() {
      if (!active || document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
      } else {
        void mount();
        refresh();
      }
    }

    function focus(event: FocusEvent) {
      keyFocus = event.type === 'focus' && root.matches(':focus-visible');
      refresh();
    }
    function begin(event: PointerEvent) {
      if (!event.isPrimary || event.button !== 0) return;
      keyFocus = false;
      root.setPointerCapture(event.pointerId);
      pointer = event.pointerId;
      previousX = event.clientX;
      previousTime = event.timeStamp;
      velocity = 0;
      if (progress < 1) progress = 1;
      refresh();
    }
    function drag(event: PointerEvent) {
      if (pointer !== event.pointerId) return;
      const delta = (3.8 * (event.clientX - previousX)) / Math.max(1, root.clientWidth);
      turn += delta;
      velocity = Math.max(-7, Math.min(7, (delta * 1000) / Math.max(8, event.timeStamp - previousTime)));
      previousX = event.clientX;
      previousTime = event.timeStamp;
      refresh();
    }
    function end(event: PointerEvent) {
      if (pointer !== event.pointerId) return;
      pointer = undefined;
      if (event.timeStamp - previousTime > 80 || event.type === 'pointercancel') velocity = 0;
      refresh();
    }
    function key(event: KeyboardEvent) {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
      keyFocus = true;
      event.preventDefault();
      event.stopPropagation();
      const direction = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : -1;
      if (event.key === 'Home' || event.key === 'End')
        turn = (event.key === 'End' ? (359 * tau) / 360 : 0) - elapsed * 0.07;
      else turn += (direction * tau) / 24;
      velocity = 0;
      progress = 1;
      refresh();
    }

    controls.refresh = refresh;
    const viewport = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
      visibility();
    });
    const size = new ResizeObserver(resize);
    size.observe(root);
    viewport.observe(root);
    document.addEventListener('visibilitychange', visibility);
    quiet.addEventListener('change', refresh);
    if (!external) {
      root.addEventListener('pointerdown', begin);
      root.addEventListener('pointermove', drag);
      root.addEventListener('pointerup', end);
      root.addEventListener('pointercancel', end);
      root.addEventListener('lostpointercapture', end);
      root.addEventListener('keydown', key);
      root.addEventListener('focus', focus);
      root.addEventListener('blur', focus);
    }
    return () => {
      disposed = true;
      controls.refresh = () => {};
      viewport.disconnect();
      size.disconnect();
      cancelAnimationFrame(frame);
      camera?.destroy();
      root.replaceChildren();
      root.removeAttribute('data-poster');
      root.removeAttribute('data-forming');
      document.removeEventListener('visibilitychange', visibility);
      quiet.removeEventListener('change', refresh);
      root.removeEventListener('pointerdown', begin);
      root.removeEventListener('pointermove', drag);
      root.removeEventListener('pointerup', end);
      root.removeEventListener('pointercancel', end);
      root.removeEventListener('lostpointercapture', end);
      root.removeEventListener('keydown', key);
      root.removeEventListener('focus', focus);
      root.removeEventListener('blur', focus);
    };
  }, [variant]);

  return (
    <div
      ref={element}
      className={s.sphere}
      data-lunar={variant}
      {...(variant === 'map'
        ? { 'aria-hidden': true }
        : {
            role: 'slider',
            tabIndex: 0,
            'aria-label': '旋转月球',
            'aria-valuemin': 0,
            'aria-valuemax': 359,
            'aria-valuenow': 0,
            'aria-valuetext': '0°',
            title: '左右拖动或按方向键旋转月球',
          })}
    />
  );
}
