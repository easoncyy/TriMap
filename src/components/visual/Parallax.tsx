'use client';
import { useEffect, useRef } from 'react';
import type { Lens } from '../../lib/model';
import s from './orbit.module.css';

// Only a small, pointer-sized layer needs updating. The stars and the orbit
// stay composited independently, and dragging never runs a particle loop.
export function Parallax({ lens, paused }: { lens: Lens; paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (paused) return;
    const canvas = ref.current!;
    const host = canvas.parentElement!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let x = 0,
      y = 0,
      frame = 0;
    let box: DOMRect | undefined;
    const ink = getComputedStyle(host).getPropertyValue('--lens').trim();
    const radius = 160;
    const dots = Array.from({ length: 42 }, (_, i) => {
      const angle = i * 2.39996;
      const r = Math.sqrt((i + 0.3) / 42) * radius;
      return { x: r * Math.cos(angle), y: r * Math.sin(angle) };
    });
    function draw() {
      frame = 0;
      const c = ctx!;
      const a = x * 0.009 + y * 0.004;
      c.setTransform(1, 0, 0, 1, radius, radius);
      c.clearRect(-radius, -radius, 2 * radius, 2 * radius);
      const light = c.createRadialGradient(0, 0, 0, 0, 0, radius);
      light.addColorStop(0, ink);
      light.addColorStop(1, 'transparent');
      c.fillStyle = light;
      c.globalAlpha = 0.15;
      c.fillRect(-radius, -radius, radius * 2, radius * 2);
      c.strokeStyle = ink;
      c.fillStyle = '#fff';
      c.lineWidth = 0.85;
      if (lens === 'cognition') {
        // Concentric, incomplete wavefronts.
        for (let i = 1; i <= 4; i++) {
          c.globalAlpha = 0.38 - i * 0.065;
          const start = a * (i % 2 ? 1 : -1) + i;
          c.beginPath();
          c.arc(0, 0, 24 * i + 8 * Math.sin(a + i), start, start + 3.5);
          c.stroke();
        }
      }
      dots.forEach((p, i) => {
        const dx = p.x + 8 * Math.cos(i + a),
          dy = p.y + 6 * Math.sin(i + a);
        const glow = Math.max(0, 1 - Math.hypot(dx, dy) / radius);
        c.globalAlpha = glow * 0.85;
        c.beginPath();
        c.arc(dx, dy, 0.5 + glow, 0, 2 * Math.PI);
        c.fill();
        c.globalAlpha = glow * 0.42;
        c.beginPath();
        c.moveTo(dx, dy);
        if (lens === 'ecology' && i >= 5) {
          const q = dots[i - 5];
          c.lineTo(q.x + 8 * Math.cos(i - 5 + a), q.y + 6 * Math.sin(i - 5 + a));
        } else if (lens === 'domain') {
          c.lineTo(dx - dy * glow * 0.84, dy + dx * glow * 0.28);
        }
        c.stroke();
      });
      canvas.style.transform = 'translate3d(' + (x - radius) + 'px,' + (y - radius) + 'px,0)';
      canvas.style.opacity = '1';
    }
    function move(e: PointerEvent) {
      if (e.pointerType !== 'mouse' || e.buttons) return;
      box ??= host.getBoundingClientRect();
      x = e.clientX - box.left;
      y = e.clientY - box.top;
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      box = undefined;
      canvas.style.opacity = '0';
    }
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerleave', reset);
    host.addEventListener('pointerdown', reset);
    window.addEventListener('scroll', reset, { passive: true });
    const size = new ResizeObserver(reset);
    size.observe(host);
    return () => {
      size.disconnect();
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerleave', reset);
      host.removeEventListener('pointerdown', reset);
      window.removeEventListener('scroll', reset);
      reset();
    };
  }, [lens, paused]);
  return <canvas ref={ref} width="320" height="320" className={s.tracer} aria-hidden="true" />;
}
