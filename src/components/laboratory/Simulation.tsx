'use client';

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Download, Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import {
  type Config,
  type Sample,
  type Strategy,
  presets,
  series,
  stepMs,
  summarize,
  strategies,
  turning,
} from '../../content/experiments/simulation';
import s from './laboratory.module.css';

const controls = [
  ['speed', '目标速度', 'mm/s', 500, 5],
  ['inference', '推理延迟', 'ms', 300, 5],
  ['communication', '通信延迟', 'ms', 200, 5],
  ['capture', '采集延迟', 'ms', 100, 5],
  ['holdMs', '指令等待', 'ms', 300, 10],
  ['jitter', '延迟抖动 ±', 'ms', 100, 5],
  ['noise', '单轴噪声 ±', 'mm', 20, 1],
  ['tolerance', '允许误差', 'mm', 80, 1],
] as const;
const frames = 120;
const fmt = (v: number) => v.toFixed(1);
const cyan = '#a7bbff',
  gold = '#ffb287',
  green = '#70e2d1';
type Point = Sample['target'];

function projection(rows: Sample[], tolerance: number) {
  // Fit every sample once at a common metric scale across the two axes.
  const points = rows.flatMap((v) => [v.target, v.predicted, v.seen]);
  const xs = points.map((v) => v.x),
    ys = points.map((v) => v.y);
  const left = Math.min(...xs),
    right = Math.max(...xs),
    low = Math.min(...ys),
    high = Math.max(...ys);
  const scale = Math.min(630 / (right - left + 2 * tolerance), 286 / (high - low + 2 * tolerance), 4);
  const x = (p: Point) => +(350 + (p.x - (left + right) / 2) * scale).toFixed(3);
  const y = (p: Point) => +(175 - (p.y - (low + high) / 2) * scale).toFixed(3);
  const path = rows.map(({ target }) => ({ x: x(target), y: y(target) }));
  const line = path.map((p) => p.x + ',' + p.y);
  const bar = [10, 25, 50, 100, 200, 500].find((v) => scale * v >= 40) ?? 500;
  return { x, y, line, path, scale, bar };
}
function Trajectory({
  rows,
  frame,
  config: c,
  onSeek,
}: {
  rows: Sample[];
  frame: number;
  config: Config;
  onSeek: (frame: number) => void;
}) {
  const r = rows[frame];
  const { seen, predicted, target } = r;
  const { x, y, line, path, scale, bar } = useMemo(() => projection(rows, c.tolerance), [rows, c.tolerance]);
  const [hover, preview] = useState<number>();
  const stationary = c.speed === 0;
  function track(event: React.PointerEvent<SVGPolylineElement>) {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const { x: px, y: py } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    let next = frame,
      best = Infinity;
    for (let i = 0; i < path.length; i++) {
      // More than one pass can cross the same location. Favour the current pass.
      const d = (path[i].x - px) ** 2 + (path[i].y - py) ** 2 + Math.min(16, Math.abs(i - frame) * 0.5);
      if (d < best) {
        next = i;
        best = d;
      }
    }
    preview(next);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) onSeek(next);
  }
  return (
    <svg
      role="img"
      aria-label={`轨迹，第 ${frame + 1} 帧，位置误差 ${fmt(r.error)} 毫米`}
      viewBox="0 0 700 350"
      className={s.plot}
    >
      <polyline
        points={line.join(' ')}
        fill="none"
        stroke="#8da2c8"
        strokeWidth="1.5"
        strokeDasharray="4 7"
      />
      <polyline
        points={line.slice(0, frame + 1).join(' ')}
        fill="none"
        stroke={green}
        strokeOpacity=".13"
        strokeWidth="10"
      />
      <polyline points={line.slice(0, frame + 1).join(' ')} fill="none" stroke={green} strokeWidth="3" />
      <circle
        cx={x(target)}
        cy={y(target)}
        r={+(c.tolerance * scale).toFixed(3)}
        stroke={green}
        strokeDasharray="4 4"
        fill={green}
        fillOpacity=".09"
      />
      <path
        d={`M${x(seen)} ${y(seen)}L${x(predicted)} ${y(predicted)}`}
        stroke={cyan}
        strokeDasharray="6 4"
        strokeWidth="2"
      />
      <path d={`M${x(predicted)} ${y(predicted)}L${x(target)} ${y(target)}`} stroke={gold} strokeWidth="4" />
      <circle cx={x(target)} cy={y(target)} r="8" fill={green} stroke="#081817" strokeWidth="2" />
      <rect
        x={x(seen) - 10}
        y={y(seen) - 10}
        width="20"
        height="20"
        stroke={cyan}
        strokeWidth="3"
        fill="none"
      />
      <path
        transform={`translate(${x(predicted)} ${y(predicted)})`}
        stroke={gold}
        fill="none"
        strokeWidth="3"
        d="M0 -14L14 0L0 14L-14 0Z"
      />
      <path d={`M18 326v6h${(bar * scale).toFixed(3)}v-6`} fill="none" stroke="#b5c7d8" strokeWidth="2" />
      <text x="18" y="316" fill="#b5c7d8" fontSize="17">
        {bar} mm
      </text>
      {!stationary && hover !== undefined && (
        <g aria-hidden="true">
          <circle cx={path[hover].x} cy={path[hover].y} r="18" stroke="white" fill="#ffffff12" />
          <text x="678" y="324" fill="#dde7fc" textAnchor="end" fontSize="21">
            {(rows[hover].timeMs / 1000).toFixed(2)} s
          </text>
        </g>
      )}
      {!stationary && (
        <polyline
          className={s.scrub}
          points={line.join(' ')}
          fill="none"
          stroke="transparent"
          strokeWidth="32"
          vectorEffect="non-scaling-stroke"
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            track(event);
          }}
          onPointerMove={track}
          onPointerLeave={() => preview(undefined)}
          onLostPointerCapture={() => preview(undefined)}
        />
      )}
    </svg>
  );
}
function History({ rows, frame, tolerance }: { rows: Sample[]; frame: number; tolerance: number }) {
  const max = Math.max(1, tolerance, ...rows.map((r) => r.error)) * 1.1;
  const y = (v: number) => (90 - (80 * v) / max).toFixed(3);
  const x = (i: number) => ((i / (frames - 1)) * 700).toFixed(3);
  const line = rows.slice(0, frame + 1).map((r, i) => x(i) + ',' + y(r.error));
  return (
    <div className={s.history}>
      <div className={s.row}>
        <strong>历史误差</strong>
        <span>
          上限 {fmt(max)} mm　虚线 {tolerance} mm
        </span>
      </div>
      <svg aria-label="历史误差曲线，横轴为时间" role="img" viewBox="0 0 700 100" preserveAspectRatio="none">
        <path d={`M0 ${y(tolerance)}H700`} stroke={green} strokeDasharray="5 5" strokeWidth="1.5" />
        <polyline points={line.join(' ')} stroke={gold} strokeWidth="2.5" fill="none" />
        <circle cx={x(frame)} cy={y(rows[frame].error)} r="4" fill={gold} />
      </svg>
      <div className={s.row}>
        <span>0 s</span>
        <span>{(rows.at(-1)!.timeMs / 1000).toFixed(2)} s</span>
      </div>
    </div>
  );
}

function save(config: Config, rows: Sample[]) {
  const json = JSON.stringify(
    { version: 1, kind: 'simulation', config, stepMs, stats: summarize(rows), rows },
    null,
    2,
  );
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'trimap-A-' + config.seed + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Simulation() {
  const prefix = useId();
  const scene = useRef<HTMLDivElement>(null);
  const [c, set] = useState<Config>(turning);
  const [frame, seek] = useState(48);
  const [playing, play] = useState(false);
  const rows = useMemo(() => series(c, frames), [c]);
  const current = rows[frame],
    history = rows.slice(0, frame + 1);
  const stats = summarize(history);
  const end = frame === frames - 1;
  const peak = useMemo(
    () => rows.reduce((worst, r, i) => (rows[worst].error < r.error ? i : worst), 0),
    [rows],
  );
  function jump(next: number) {
    play(false);
    seek(next);
  }
  useEffect(() => {
    if (!playing) return;
    if (end) {
      play(false);
      return;
    }
    const timer = setInterval(() => seek((f) => Math.min(f + 1, frames - 1)), stepMs);
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const stop = () => play(false);
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    });
    visibility.observe(scene.current!);
    motion.addEventListener('change', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      clearInterval(timer);
      visibility.disconnect();
      motion.removeEventListener('change', stop);
      document.removeEventListener('visibilitychange', stop);
    };
  }, [playing, end]);
  return (
    <>
      <div className={s.grid}>
        <div className={s.scene} ref={scene}>
          <div className={s.field}>
            <div className={s.row}>
              <span>
                位置误差 <b style={{ color: current.within ? green : gold }}>{fmt(current.error)}</b> mm
              </span>
              <span>
                {current.within ? '阈值内' : '超出阈值'} · 观测距今 {fmt(current.ageMs)} ms
              </span>
            </div>
            <Trajectory rows={rows} frame={frame} config={c} onSeek={jump} />
            <div className={s.legend}>
              <span style={{ color: green }}>● 真实目标</span>
              <span style={{ color: cyan }}>□ 历史观测</span>
              <span style={{ color: gold }}>◇ 预测位置</span>
              {c.speed > 0 && <small>沿轨迹拖动选帧</small>}
            </div>
          </div>
          <div className={s.seek}>
            <input
              type="range"
              aria-label="跳至模拟帧"
              min={1}
              max={frames}
              value={frame + 1}
              style={{ '--level': (frame / (frames - 1)) * 100 + '%' } as CSSProperties}
              aria-valuetext={`第 ${frame + 1} 帧，共 ${frames} 帧，${(current.timeMs / 1000).toFixed(2)} 秒`}
              onChange={(e) => jump(Number(e.target.value) - 1)}
            />
            <span>
              {frame + 1} / {frames}
            </span>
          </div>
          <div className={s.playback}>
            <button
              className={s.primary}
              onClick={() => {
                if (end) seek(0);
                play(!playing);
              }}
            >
              {playing ? <Pause /> : <Play />}
              {playing ? '暂停' : end ? '重播' : '播放'}
            </button>
            <button disabled={end} onClick={() => jump(frame + 1)}>
              <StepForward />
              单步
            </button>
            <button onClick={() => jump(0)}>
              <RotateCcw />
              重置
            </button>
            <span>{(current.timeMs / 1000).toFixed(2)} s</span>
            <button title={'跳至全程最大误差 · 第 ' + (peak + 1) + ' 帧'} onClick={() => jump(peak)}>
              定位峰值
            </button>
            <button title="导出 JSON" onClick={() => save(c, history)}>
              <Download />
              导出 JSON
            </button>
          </div>
          <History rows={rows} frame={frame} tolerance={c.tolerance} />
          <dl className={s.stats}>
            {Object.entries({
              帧数: stats.n,
              均值: fmt(stats.mean),
              中位数: fmt(stats.median),
              P95: fmt(stats.p95),
              最大值: fmt(stats.max),
              阈值内: fmt(stats.withinRate * 100) + '%',
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={s.params}>
          <div className={s.feedback}>
            本帧 {fmt(current.error)} mm　·　阈值内 {fmt(stats.withinRate * 100)}%　·　P95 {fmt(stats.p95)} mm
          </div>
          <label>
            预设场景
            <select
              value={presets.findIndex((p) => JSON.stringify(p.config) === JSON.stringify(c))}
              onChange={(e) => {
                set(presets[+e.target.value].config);
                play(false);
                seek(48);
              }}
            >
              <option value="-1" disabled>
                自定义
              </option>
              {presets.map((p, i) => (
                <option key={p.name} value={i}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            预测策略
            <select value={c.strategy} onChange={(e) => set({ ...c, strategy: e.target.value as Strategy })}>
              {Object.entries(strategies).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {controls.map(([key, name, unit, max, step]) => (
            <div key={key}>
              <div className={s.row}>
                <label htmlFor={prefix + key}>{name}</label>
                <output htmlFor={prefix + key}>
                  {c[key]} {unit}
                </output>
              </div>
              <input
                id={prefix + key}
                type="range"
                min="0"
                max={max}
                step={step}
                value={c[key]}
                style={{ '--level': (c[key] / max) * 100 + '%' } as CSSProperties}
                onChange={(e) => set({ ...c, [key]: +e.target.value })}
              />
            </div>
          ))}
          <div className={s.row}>
            <span>
              种子 {c.seed} · {c.motion === 'turn' ? '变速转弯' : '匀速直线'}
            </span>
            <button onClick={() => set({ ...c, seed: c.seed + 1 })}>换方向</button>
          </div>
        </div>
      </div>
      <details className={s.details}>
        <summary>简化数学模型与试验边界</summary>
        <p>
          匀速直线、无噪声且沿用历史位置时，e = v × Δt。
          {current.theory !== null
            ? `本帧理论值 ${fmt(current.theory)} mm，模拟值 ${fmt(current.error)} mm。`
            : '当前配置不满足全部条件。'}
        </p>
        <p>
          Δt 为采集、推理、通信和抖动之和（下限为零），再加指令等待。周期重观测每 50 ms
          更新一次，等待只计剩余时间。匀速外推用相距 100 ms
          的两次观测估算速度，预测位置为观测位置加上估计速度乘 Δt。转弯时速度滑杆指定平均速率。
        </p>
        <p>
          绿圈半径为允许误差。每帧间隔 50 ms，统计从第 1 帧到当前帧，误差单位为
          mm。改参会按同一随机序列重算历史。帧之间有关联，阈值内比例不能推算真实抓放成功率。
        </p>
      </details>
      <div className={s.links}>
        离线配对模拟
        <a href="/experiments/a/comparison.svg">策略对照图</a>
        <a href="/experiments/a/summary.json" download>
          配置与统计
        </a>
        <a href="/experiments/a/raw.csv" download>
          原始 CSV
        </a>
      </div>
    </>
  );
}
