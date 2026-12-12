import { useId } from 'react';
import { ArrowUpRight } from 'lucide-react';
import s from './observatory.module.css';

const fields = [
  ['domain', 'task', '领域地图', 'DOMAIN', '任务 · 感知 · 操作'],
  ['ecology', 'lerobot', '生态地图', 'ECOSYSTEM', '团队 · 论文 · 资源'],
  ['cognition', 'question', '认知地图', 'COGNITION', '判断 · 证据 · 反思'],
] as const;

// Project a seeded disc into the orbital plane. Group dust by magnitude to keep
// a few static paths per cluster, including in server-rendered HTML.
function dust(seed: number) {
  let state = seed;
  const random = () => ((state = Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const paths = ['', '', ''];
  for (let i = 0; i < 370; i++) {
    const t = random() * Math.PI * 2;
    const radius = 15 + Math.pow(random(), 1.55) * 178;
    const x = radius * Math.cos(t),
      y = radius * Math.sin(t) * 0.36 + (random() - 0.5) * 39;
    const k = i % 17 === 0 ? 2 : i % 4 === 0 ? 1 : 0;
    paths[k] += 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'h.1';
  }
  return paths;
}
const skies = fields.map((_, i) => dust(65 + i));
const moons = [
  [-136, 26, 10],
  [-85, -39, 12],
  [-31, 34, 7],
  [74, -32, 9],
  [121, 23, 14],
  [162, -14, 6],
  [43, 52, 8],
  [-171, -13, 6],
];

function Cluster({ index }: { index: number }) {
  const id = 'orb' + useId().replace(/[^a-z0-9]/gi, '');
  const ref = (name: string) => 'url(#' + id + name + ')';
  const tilt = [-14, 12, -18][index];
  return (
    <svg className={s.orbits} viewBox="-212 -120 424 240" aria-hidden="true">
      <defs>
        <radialGradient id={id + 'mist'}>
          <stop stopColor="#fffff2" stopOpacity=".8" />
          <stop offset=".13" stopColor="currentColor" stopOpacity=".4" />
          <stop offset=".48" stopColor="currentColor" stopOpacity=".12" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + 'ice'} x2=".73" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".28" stopColor="currentColor" stopOpacity=".85" />
          <stop offset=".52" stopColor="#d5edff" stopOpacity=".3" />
          <stop offset=".77" stopColor="#eaf7ff" stopOpacity=".82" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".48" />
        </linearGradient>
        <g id={id + 'glass'} stroke="#e9fbff" strokeWidth=".55" strokeLinejoin="round">
          <path fill={ref('ice')} d="M0-41 28 11 2 35-26 10Z" />
          <path fill="#0b354b" fillOpacity=".52" d="M0-41 2 35 28 11Z" />
          <path fill="#e3f7ff" fillOpacity=".35" d="M0-41-12 6-26 10Z" />
          <path fill="currentColor" fillOpacity=".32" d="M-26 10 4-2 28 11 2 35Z" />
          <path fill="none" strokeOpacity=".8" d="M0-41 16 7 2 35-12 6 28 11M-26 10 16 7" />
          <path d="M0-41-26 10 2 35M0-41 4-2" fill="none" strokeWidth="1.1" />
        </g>
        <path id={id + 'spark'} fill="#fffbe6" d="M0-9 1-1 8 0 1 1 0 9-1 1-8 0-1-1Z" />
      </defs>
      <g transform={'rotate(' + tilt + ')'}>
        <ellipse rx="173" ry="82" fill={ref('mist')} />
        <g fill="none" stroke="currentColor" strokeWidth=".7">
          <ellipse rx="189" ry="57" opacity=".44" />
          <ellipse rx="138" ry="43" opacity=".52" />
          <ellipse rx="100" ry="38" transform="rotate(-14)" opacity=".3" />
          <ellipse rx="170" ry="66" strokeDasharray="1 6" opacity=".55" />
          <path d="M-136 26-85-39 0 0 121 23 74-32 0 0-31 34-136 26M121 23 162-14" opacity=".39" />
        </g>
        <g className={s.dust} strokeLinecap="round">
          {skies[index].map((d, i) => (
            <path
              key={i}
              d={d}
              stroke={i === 2 ? '#fff' : 'currentColor'}
              strokeWidth={[1, 1.7, 2.5][i]}
              opacity={[0.51, 0.78, 0.94][i]}
            />
          ))}
        </g>
        {moons.map(([x, y, r], i) => (
          <use
            key={i}
            href={'#' + id + 'glass'}
            transform={'translate(' + x + ' ' + y + ') rotate(' + -tilt + ') scale(' + r / 40 + ')'}
          />
        ))}
        <g className={s.spark}>
          <use href={'#' + id + 'spark'} x="-99" y="33" />
          <use href={'#' + id + 'spark'} x="61" y="-39" />
          <use href={'#' + id + 'spark'} x="136" y="5" />
        </g>
      </g>
      <g className={s.crystal}>
        <use href={'#' + id + 'glass'} />
        <use href={'#' + id + 'spark'} x="0" y="-40" />
      </g>
    </svg>
  );
}

export default function Dispersion({ mapPath }: { mapPath: string }) {
  return (
    <section className={s.universe} aria-label="选择星群进入地图">
      {fields.map(([lens, focus, name, en, topics], index) => (
        <a
          key={lens}
          className={s.cluster}
          data-lens={lens}
          href={mapPath + '?atlas=g65&lens=' + lens + '&focus=' + focus}
          aria-label={'进入' + name}
        >
          <Cluster index={index} />
          <div className={s.legend}>
            <small>
              0{index + 1}　{en}
            </small>
            <strong>
              {name}
              <ArrowUpRight size={16} />
            </strong>
            <span>{topics}</span>
          </div>
        </a>
      ))}
    </section>
  );
}
