import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { strategies } from './simulation.ts';
const dir = resolve(
  process.argv[2] || fileURLToPath(new URL('../../../public/experiments/a', import.meta.url)),
);
const { results, seeds, frames } = JSON.parse(readFileSync(resolve(dir, 'summary.json'), 'utf8'));
const rows = results.filter((r) => r.id.startsWith('A3'));
const max = Math.ceil(Math.max(...rows.map((r) => r.p95)) / 20) * 20;
const x = (n) => 200 + (540 * n) / max;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="566" viewBox="0 0 960 566" role="img">
<title>转弯轨迹的配对模拟，平均误差和 P95，单位毫米</title>
<rect width="960" height="566" fill="#0d151e"/>
<g fill="#eaf2f8" font-family="system-ui,sans-serif" font-size="16">
<text x="32" y="45" font-size="24">预测策略与位置误差 · 二维模拟</text>
<text x="32" y="80" fill="#acbfd0">每项 ${seeds.length} 条轨迹 × ${frames} 帧　｜　色条为均值，白点为 P95　｜　虚线为 ${rows[0].config.tolerance} mm 阈值</text>
<text x="32" y="125">策略 / 推理延迟</text><text x="800" y="125">均值 / P95 (mm)</text>
${Array.from({ length: 5 }, (_, i) => `<path d="M${x((i * max) / 4)} 138v388" stroke="#304358"/><text x="${x((i * max) / 4)}" y="125" text-anchor="middle">${(i * max) / 4}</text>`).join('')}
<path d="M${x(rows[0].config.tolerance)} 138v388" stroke="#f2bc68" stroke-dasharray="6 6"/>
${rows
  .map(
    (r, i) => `<g transform="translate(0 ${160 + i * 47 + (i >= 4 ? 14 : 0)})">
<text x="32" y="6">${strategies[r.config.strategy]} · ${r.config.inference} ms</text>
<rect x="200" y="-7" width="${x(r.mean) - 200}" height="14" fill="${i < 4 ? '#5ec4f2' : '#4dd4ac'}"/>
<circle cx="${x(r.p95)}" r="5" fill="white"/>
<text x="800" y="6">${r.mean.toFixed(2)} / ${r.p95.toFixed(2)}</text></g>`,
  )
  .join('')}
</g></svg>`;
writeFileSync(resolve(dir, 'comparison.svg'), svg);
