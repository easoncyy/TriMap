'use client';

import { useEffect, useRef } from 'react';
import { Moonrise } from './Moonrise';
import LunarSphere from './LunarSphere';
import { lightField } from './light-field';
import s from './observatory.module.css';

export default function Atmosphere({ paused }: { paused: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const screen = canvas.current!;
    const scene = screen.parentElement!;
    const lunar = scene.querySelector<HTMLElement>('[data-lunar="hero"]')!;
    const spark = scene.querySelector<HTMLElement>('[data-spark]')!;
    const hero = scene.parentElement!;
    const title = hero.querySelector<HTMLElement>('h1 > span')!;
    if (paused || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let width = 1,
      height = 1,
      dx = 0,
      dy = 0;
    let frame = 0,
      visible = false,
      previous = 0,
      time = 0;
    let x = 0.5,
      y = 0.5,
      strength = 0,
      panX = 0,
      panY = 0;
    let field: ReturnType<typeof lightField>;
    const trail = new Float32Array(30);
    const resize = () => {
      width = scene.clientWidth;
      height = scene.clientHeight;
      const box = hero.getBoundingClientRect(),
        text = title.getBoundingClientRect();
      dx = text.left - box.left;
      dy = text.top - box.top;
      field?.resize(width, height);
    };
    const move = (event: PointerEvent) => {
      const rect = hero.getBoundingClientRect();
      x = (event.clientX - rect.left) / width;
      y = Math.min(1, (event.clientY - rect.top) / height);
      if (strength < 0.01) {
        for (let i = 0; i < trail.length; i += 3) {
          trail[i] = x;
          trail[i + 1] = y;
        }
      }
      // The globe has its own gesture. Do not draw the pointer flare over its terrain.
      strength = event.target === lunar ? 0 : 1;
    };
    const leave = () => {
      strength = 0;
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const elapsed = Math.min(0.052, (now - previous) / 1000);
      if (elapsed < (strength > 0.1 ? 0.012 : 0.029)) return;
      previous = now;
      time += elapsed;
      const k = 1 - Math.exp(-elapsed * 24);
      const ease = 1 - Math.exp(-elapsed * 4);
      strength *= Math.exp(-elapsed * 1.65);
      for (let i = 0; i < trail.length; i += 3) {
        trail[i] += ((i ? trail[i - 3] : x) - trail[i]) * k;
        trail[i + 1] += ((i ? trail[i - 2] : y) - trail[i + 1]) * k;
        trail[i + 2] += ((i ? trail[i - 1] * 0.81 : strength) - trail[i + 2]) * k;
      }
      const depth = Math.max(0, window.scrollY / height);
      panX += ((x - 0.5) * 34 - panX) * ease;
      panY += ((y - 0.5) * 25 - panY) * ease;
      scene.style.setProperty('--px', panX.toFixed(2) + 'px');
      scene.style.setProperty('--py', (panY + height * depth * 0.23).toFixed(2) + 'px');
      if (trail[2] > 0.002 || title.style.getPropertyValue('--shine')) {
        spark.style.opacity = String(trail[2] * 0.86);
        spark.style.transform = 'translate3d(' + trail[0] * width + 'px,' + trail[1] * height + 'px,0)';
        title.style.setProperty('--shine', trail[2] > 0.002 ? String(Math.min(1, trail[2] * 2)) : '');
        title.style.setProperty('--mx', trail[0] * width - dx + 'px');
        title.style.setProperty('--my', trail[1] * height - dy + 'px');
      }
      field?.draw(time, trail);
    };

    const image = new Image();
    image.onload = () => {
      field?.destroy();
      field = lightField(screen, image);
      if (!field) return;
      resize();
      field.draw(0, trail);
      screen.style.opacity = '1';
    };
    const compact = matchMedia('(max-width: 600px)');
    const load = () => {
      image.src = compact.matches ? '/visual/aurora-small.webp' : '/visual/aurora.webp';
    };
    load();
    compact.addEventListener('change', load);
    const lose = () => {
      screen.style.opacity = '0';
      field = undefined;
    };
    screen.addEventListener('webglcontextlost', lose);
    const viewport = new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      if (visible) frame = requestAnimationFrame(tick);
      else cancelAnimationFrame(frame);
    });
    viewport.observe(hero);
    const sizing = new ResizeObserver(resize);
    sizing.observe(scene);
    sizing.observe(title);
    hero.addEventListener('pointermove', move, { passive: true });
    hero.addEventListener('pointerleave', leave);
    return () => {
      compact.removeEventListener('change', load);
      image.onload = null;
      spark.style.opacity = '0';
      screen.removeEventListener('webglcontextlost', lose);
      viewport.disconnect();
      sizing.disconnect();
      hero.removeEventListener('pointermove', move);
      hero.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(frame);
      field?.destroy();
      screen.style.opacity = '0';
      title.style.removeProperty('--shine');
      scene.style.removeProperty('--px');
      scene.style.removeProperty('--py');
    };
  }, [paused]);

  return (
    <>
      <div className={s.scene}>
        <canvas aria-hidden="true" className={s.gas} ref={canvas} />
        <div className={s.stars} />
        <div className={s.system}>
          <div className={s.moon}>
            <LunarSphere variant="hero" paused={paused} />
          </div>
          <svg aria-hidden="true" className={s.orbit} viewBox="-500 -500 1000 1000" fill="none">
            <defs>
              <linearGradient id="inclination">
                <stop stopColor="#dccaff" stopOpacity=".08" />
                <stop offset=".3" stopColor="#cbd7ff" stopOpacity=".64" />
                <stop offset=".8" stopColor="#ffe1cc" stopOpacity=".8" />
                <stop offset="1" stopColor="#e5bfff" stopOpacity=".05" />
              </linearGradient>
            </defs>
            <g transform="rotate(-24)" stroke="url(#inclination)" strokeWidth="1.8">
              <path d="M-474 -161 C-1030 -122 -1056 172 0 172 S1030 -122 474 -161" />
              <path
                d="M-487 -113 C-970 -60 -1025 191 -50 189 S998 -86 493 -94"
                opacity=".55"
                strokeDasharray="1.2 12"
              />
            </g>
          </svg>
          <i className={s.satellite} />
          <i className={s.beacon} />
          <i className={s.polaris} />
        </div>
        <div data-spark="" className={s.spark} />
      </div>
      <Moonrise paused={paused} />
    </>
  );
}
