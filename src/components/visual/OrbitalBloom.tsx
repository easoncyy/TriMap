'use client';

import { useEffect, useRef } from 'react';

const spectrum = {
  domain: [81, 115, 255, 235, 156, 242, 0],
  ecology: [38, 200, 190, 188, 246, 144, 1],
  cognition: [255, 90, 73, 255, 207, 138, -1],
};
type Props = { paused: boolean; lens: keyof typeof spectrum };

const { PI, sin, cos } = Math;
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const smooth = (n: number) => clamp(n) ** 2 * (3 - 2 * clamp(n));

// Each filament follows one meridian of a cupped petal. The same seeded
// coordinates are used for all three lenses so the flower can turn in place.
function bloom() {
  let seed = 65;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const petals = [7, 5, 6].flatMap((count, layer) =>
    Array.from({ length: count }, (_, n) => ({
      angle: ((n + 0.17) * 2 * PI) / count + layer * 0.46 + 0.14 * random(),
      radius: (0.88 - layer * 0.21) * (0.89 + 0.18 * random()),
      skew: random() - 0.5,
      lift: random() * 0.3 - 0.15 + 0.19 * layer,
      phase: random() * 2 * PI,
      layer,
      delay: random() * 0.16 + layer * 0.08,
    })),
  );
  const pollen = Array.from({ length: 130 }, (_, i) => ({
    angle: i * 2.39996,
    radius: Math.sqrt(i / 130) * (0.12 + random() * 0.1),
    height: 0.25 + random() * 0.13,
    size: 0.002 + random() * 0.005,
  }));
  const dust = Array.from({ length: 760 }, (_, i) => ({
    angle: random() * 2 * PI,
    radius: random() ** 0.68,
    speed: 0.1 + random() * 0.14,
    size: i % 65 ? 0.001 + random() * 0.005 : 0.0075,
  }));
  // Cache the fixed radial profile rather than reevaluating it for every
  // fibre on every frame. Reversing the final edge closes each petal.
  const profile = Array.from({ length: 29 }, (_, i) => {
    const f = i / 28;
    return { f, side: sin(f * PI * 0.85), distance: 1 - (1 - f) ** 1.6, lift: 0.12 * sin(f * 2 * PI) };
  });
  const color = [...spectrum.domain];
  const ink = (start: number) =>
    'rgb(' +
    color
      .slice(start, start + 3)
      .map(Math.round)
      .join(',') +
    ')';

  return (
    ctx: CanvasRenderingContext2D,
    lens: Props['lens'],
    t: number,
    open: number,
    x: number,
    y: number,
    blend: number,
  ) => {
    const unit = ctx.canvas.width / 2;
    ctx.setTransform(unit, 0, 0, unit, unit, unit);
    ctx.clearRect(-1, -1, 2, 2);
    ctx.globalCompositeOperation = 'lighter';
    color.forEach((c, i) => {
      color[i] += blend * (spectrum[lens][i] - c);
    });
    const base = ink(0),
      tip = ink(3),
      shape = color[6];
    const pitch = 0.42 + sin(t * 0.37) * 0.065 + y * 0.16;
    const yaw = -0.19 + cos(t * 0.28) * 0.07 + x * 0.2;
    const cp = cos(pitch),
      sp = sin(pitch),
      cy = cos(yaw),
      sy = sin(yaw);
    // Leave clearance for the wider petals when the viewer turns the flower.
    const scale = 1 - 0.078 * shape * shape;
    const spin = 0.2 * sin(t * 0.26) + shape * 0.34 + (1 - open) * 0.46;
    const haze = (u: number, v: number, radius: number, tint: string, alpha: number) => {
      const glow = ctx.createRadialGradient(u, v, 0, u, v, radius);
      glow.addColorStop(0, tint);
      glow.addColorStop(1, 'transparent');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = glow;
      ctx.fillRect(u - radius, v - radius, 2 * radius, 2 * radius);
    };
    haze(0, 0, 0.4 + 0.5 * open, base, 0.18);
    for (const p of petals) {
      const amount = smooth((open - p.delay) / (1 - p.delay));
      const wave = sin(t * 0.54 + p.phase);
      const a = p.angle + spin + wave * 0.03;
      const ca = cos(a),
        sa = sin(a);
      const radius = p.radius * scale * (0.26 + 0.74 * amount) * (1 + 0.035 * wave);
      const width = radius * (0.353 + 0.05 * p.layer + 0.06 * shape);
      const curl = p.lift + 0.43 * (1 - amount) + wave * 0.046;
      const dx = ca * radius * cy + sy * (curl * cp - sa * radius * sp);
      const dy = sa * radius * cp + curl * sp;
      const gradient = ctx.createLinearGradient(0, 0, dx, dy);
      gradient.addColorStop(0, 'transparent');
      gradient.addColorStop(0.37, base);
      gradient.addColorStop(0.59, p.layer === 1 ? tip : base);
      gradient.addColorStop(1, tip);
      ctx.strokeStyle = gradient;
      const threads = 43 - p.layer * 8;
      const outline = new Path2D();
      ctx.fillStyle = tip;
      for (let j = 0; j <= threads; j++) {
        const u = (2 * j) / threads - 1;
        const fold = 0.033 * sin(7 * u + p.phase + wave) + 0.009 * sin(14 * u);
        const rim = j === 0 || j === threads;
        ctx.beginPath();
        ctx.lineWidth = rim ? 0.003 : 0.0019;
        ctx.globalAlpha = (rim ? 0.82 : 0.3 + 0.25 * cos(1.5 * j + p.phase + wave)) * (0.64 + amount * 0.36);
        for (let k = 0; k <= 28; k++) {
          const { f, side, distance, lift } = profile[j === threads ? 28 - k : k];
          const r = radius * distance * (1 - u * u * f * 0.14 + fold * f);
          const w = width * (u * side * (0.44 + f) + f * f * p.skew + 0.16 * f * wave);
          const h = radius * (lift + side * (0.18 * u * u + fold + u * p.skew)) + curl * f;
          const px = ca * r - sa * w,
            py = sa * r + ca * w;
          const screenX = px * cy + sy * (h * cp - py * sp);
          const screenY = py * cp + h * sp;
          if (rim || k === 28) outline.lineTo(screenX, screenY);
          ctx.lineTo(screenX, screenY);
          if (!rim && (k * 17 + j * 9) % 23 === 0) {
            ctx.fillRect(screenX, screenY, 0.0034, 0.0034);
          }
        }
        ctx.stroke();
      }
      ctx.fillStyle = gradient;
      ctx.globalAlpha = (0.06 + 0.1 * amount) / (1 + p.layer * 0.5);
      ctx.fill(outline);
      ctx.lineWidth = 0.002;
      ctx.globalAlpha = 0.65;
      ctx.stroke(outline);
      haze(dx * 0.75, dy * 0.75, radius * 0.5, p.layer === 1 ? tip : base, amount * 0.12);
    }
    const focusX = sy * cp * 0.32,
      focusY = sp * 0.32;
    haze(focusX, focusY, 0.27, tip, 0.56);
    for (const p of pollen) {
      const angle = p.angle + spin;
      const r = p.radius * (0.35 + open * 0.65);
      const h = p.height + 0.018 * sin(angle + t);
      const u = cos(angle) * r * cy + (h * cp - sin(angle) * r * sp) * sy;
      const v = sin(angle) * r * cp + h * sp;
      ctx.strokeStyle = '#fde0b4';
      ctx.globalAlpha = 0.27;
      ctx.lineWidth = 0.0015;
      ctx.beginPath();
      ctx.moveTo(focusX * 0.32, focusY * 0.32);
      ctx.quadraticCurveTo(focusX * 0.8, focusY * 0.8, u, v);
      ctx.stroke();
      ctx.fillStyle = '#ffe8af';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(u, v, p.size, 0, 2 * PI);
      ctx.fill();
    }
    for (const p of dust) {
      const a = p.angle + spin * 0.48 + p.speed * t * 0.24;
      const r = p.radius * (0.7 + 0.26 * open);
      const u = cos(a) * r,
        v = sin(a) * r;
      const s = p.size * (0.78 + 0.22 * sin(t + p.angle * 25));
      if (p.size > 0.007 && p.radius < 0.9) {
        haze(u, v, 0.032, tip, 0.38);
        ctx.globalAlpha = 0.74;
        ctx.fillStyle = '#fffffe';
        ctx.fillRect(u - s * 0.22, v - s * 2.4, s * 0.44, 4.8 * s);
        ctx.fillRect(u - s * 1.8, v - s * 0.22, s * 3.6, s * 0.44);
      }
      ctx.globalAlpha = (1 - smooth((r - 0.74) / 0.23)) * clamp(150 * s);
      ctx.fillStyle = p.size > 0.007 ? '#ffffff' : tip;
      ctx.fillRect(u - s * 0.5, v - s * 0.5, s, s);
    }
  };
}

export default function OrbitalBloom({ paused, lens }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const controls = useRef<{ paused: boolean; lens: Props['lens']; update?: () => void }>({ paused, lens });

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const state = controls.current;
    const quiet = matchMedia('(prefers-reduced-motion: reduce)');
    const draw = bloom();
    let inView = false,
      frame = 0,
      time = 0,
      last = 0,
      x = 0,
      y = 0;
    let targetX = 0,
      targetY = 0,
      opened = 0;
    const render = (now: number) => {
      frame = 0;
      const still = quiet.matches || state.paused;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      const blend = still ? 1 : 1 - Math.exp(-dt * 7);
      const bounds = el.getBoundingClientRect();
      if (!bounds.height) return;
      const progress = (innerHeight - bounds.top) / (Math.min(innerHeight, bounds.height) * 0.84);
      if (!still) time += dt;
      x += ((still ? 0 : targetX) - x) * blend;
      y += ((still ? 0 : targetY) - y) * blend;
      opened += ((still ? 1 : clamp(progress)) - opened) * blend;
      draw(ctx, state.lens, time, opened, x, y, blend);
      if (!still) frame = requestAnimationFrame(render);
    };
    function update() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      if (inView && !document.hidden) frame = requestAnimationFrame(render);
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      update();
    });
    const size = new ResizeObserver(([entry]) => {
      const width = Math.min(1200, Math.max(640, Math.round(entry.contentRect.width * devicePixelRatio)));
      if (el.width !== width) el.width = el.height = width;
      update();
    });
    const point = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      targetX = (2 * (e.clientX - r.left)) / r.width - 1;
      targetY = (2 * (e.clientY - r.top)) / r.height - 1;
    };
    function reset() {
      targetX = targetY = 0;
    }
    state.update = update;
    observer.observe(el);
    size.observe(el);
    el.addEventListener('pointermove', point);
    el.addEventListener('pointerleave', reset);
    quiet.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      state.update = undefined;
      observer.disconnect();
      size.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', point);
      el.removeEventListener('pointerleave', reset);
      quiet.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  useEffect(() => {
    Object.assign(controls.current, { paused, lens });
    controls.current.update?.();
  }, [paused, lens]);

  return (
    <canvas ref={canvas} aria-hidden="true" style={{ display: 'block', width: '100%', aspectRatio: 1 }} />
  );
}
