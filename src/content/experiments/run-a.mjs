import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { ideal, turning, strategies, stepMs, baselineMs, series, summarize } from './simulation.ts';

const out = resolve(
  process.argv[2] || fileURLToPath(new URL('../../../public/experiments/a', import.meta.url)),
);
mkdirSync(out, { recursive: true });
const seeds = [65, 314, 2718, 2026];
const frames = 120;
const cases = [
  ['A1', ideal],
  ['A1-fast', { ...ideal, speed: 400, inference: 30 }],
  ['A2', { ...turning, strategy: 'hold', speed: 100, tolerance: 10 }],
  ['A2-fast', { ...turning, strategy: 'hold', speed: 350, tolerance: 40 }],
  ...[70, 15].flatMap((inference) =>
    Object.keys(strategies).map((strategy) => [
      `A3-${inference}-${strategy}`,
      { ...turning, strategy, inference },
    ]),
  ),
];
const csv = [
  'case,seed,frame,timeMs,jitterMs,latencyMs,ageMs,x,y,seenX,seenY,previousX,previousY,predictedX,predictedY,error,within,theory',
];
const results = cases.map(([id, { seed: _, ...config }]) => {
  const rows = seeds.flatMap((seed) => {
    const run = series({ ...config, seed }, frames);
    for (const r of run) {
      csv.push(
        [
          id,
          seed,
          r.frame,
          r.timeMs,
          r.jitterMs,
          r.latencyMs,
          r.ageMs,
          r.target.x,
          r.target.y,
          r.seen.x,
          r.seen.y,
          r.previous.x,
          r.previous.y,
          r.predicted.x,
          r.predicted.y,
          r.error,
          +r.within,
          r.theory,
        ].join(','),
      );
    }
    return run;
  });
  const residual = id.startsWith('A1') ? Math.max(...rows.map((r) => Math.abs(r.error - r.theory))) : null;
  if (residual !== null && residual > 1e-9) throw Error('A1 residual exceeded tolerance');
  return { id, config, ...summarize(rows), residual };
});
const output = { version: 1, kind: 'simulation', stepMs, baselineMs, seeds, frames, results };
writeFileSync(resolve(out, 'summary.json'), JSON.stringify(output, null, 2) + '\n');
writeFileSync(resolve(out, 'raw.csv'), csv.join('\n') + '\n');
console.table(results.map(({ config, ...stats }) => stats));
await import('./chart-a.mjs');
