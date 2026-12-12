// Physical units throughout: millimetres, seconds for trajectory math, milliseconds for clocks.
export const strategies = {
  hold: '沿用历史位置',
  velocity: '匀速外推',
  refresh: '周期重观测',
  combined: '重观测后外推',
} as const;
export type Strategy = keyof typeof strategies;
export type Config = {
  speed: number;
  inference: number;
  communication: number;
  capture: number;
  noise: number;
  jitter: number;
  tolerance: number;
  holdMs: number;
  motion: 'line' | 'turn';
  seed: number;
  strategy: Strategy;
};
export const stepMs = 50;
export const baselineMs = 100;
export const ideal: Config = {
  speed: 200,
  inference: 70,
  communication: 20,
  capture: 10,
  noise: 0,
  jitter: 0,
  tolerance: 20,
  holdMs: 0,
  motion: 'line',
  seed: 65,
  strategy: 'hold',
};
export const turning: Config = {
  ...ideal,
  motion: 'turn',
  holdMs: 150,
  noise: 2,
  jitter: 25,
  strategy: 'velocity',
};
export const presets = [
  { name: '转弯与加速', config: turning },
  { name: '匀速公式验证', config: ideal },
  { name: '快速推理与强噪声', config: { ...turning, inference: 15, noise: 10 } },
  { name: '通信拥塞', config: { ...turning, communication: 150, jitter: 90 } },
];

// Stateless hash. Independent keys keep the same path and perturbations across strategies.
function random(seed: number, key: number) {
  let n = (seed ^ Math.imul(key + 1, 0x9e3779b9)) >>> 0;
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d);
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function position(c: Config, ms: number) {
  const t = ms / 1000;
  const angle = 2 * Math.PI * random(c.seed, -1);
  let x = c.speed * t,
    y = 0;
  if (c.motion === 'turn') {
    const a = 1.6 * t + 0.35 * Math.sin(2 * t);
    x = (c.speed * Math.sin(a)) / 1.6;
    y = (c.speed * (1 - Math.cos(a))) / 1.6;
  }
  return { x: x * Math.cos(angle) - y * Math.sin(angle), y: x * Math.sin(angle) + y * Math.cos(angle) };
}

export function sample(c: Config, frame: number) {
  const timeMs = frame * stepMs;
  const jitterMs = (2 * random(c.seed, frame * 5) - 1) * c.jitter;
  const latencyMs = Math.max(0, c.capture + c.communication + c.inference + jitterMs);
  const refreshed = c.strategy === 'refresh' || c.strategy === 'combined';
  const ageMs = latencyMs + (refreshed ? c.holdMs % stepMs : c.holdMs);
  const target = position(c, timeMs);
  function observe(offset: number, key: number) {
    const p = position(c, timeMs - ageMs - offset);
    const noise = (i: number) => c.noise * (2 * random(c.seed, frame * 5 + i) - 1);
    return { x: p.x + noise(key), y: p.y + noise(key + 1) };
  }
  const seen = observe(0, 1);
  const previous = observe(baselineMs, 3);
  const scale = c.strategy === 'velocity' || c.strategy === 'combined' ? ageMs / baselineMs : 0;
  const predicted = { x: seen.x + (seen.x - previous.x) * scale, y: seen.y + (seen.y - previous.y) * scale };
  const error = Math.hypot(target.x - predicted.x, target.y - predicted.y);
  const theory = c.motion === 'line' && !c.noise && c.strategy === 'hold' ? (c.speed * ageMs) / 1000 : null;
  return {
    frame,
    timeMs,
    jitterMs,
    latencyMs,
    ageMs,
    target,
    seen,
    previous,
    predicted,
    error,
    within: error <= c.tolerance + 1e-9,
    theory,
  };
}
export type Sample = ReturnType<typeof sample>;
export function series(c: Config, count: number) {
  return Array.from({ length: count }, (_, i) => sample(c, i));
}
export function summarize(rows: Sample[]) {
  if (!rows.length) throw Error('至少需要一次试验');
  const n = rows.length;
  const values = rows.map((r) => r.error).sort((a, b) => a - b);
  function percentile(p: number) {
    const index = (n - 1) * p;
    const lo = Math.floor(index);
    return values[lo] + (values[Math.ceil(index)] - values[lo]) * (index - lo);
  }
  return {
    n,
    mean: values.reduce((a, b) => a + b, 0) / n,
    median: percentile(0.5),
    p95: percentile(0.95),
    max: values[n - 1],
    withinRate: rows.filter((r) => r.within).length / n,
  };
}
