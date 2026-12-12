import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import AccretionDisk from './AccretionDisk';
import s from './observatory.module.css';

const fields = [
  ['domain', 'task', '领域地图', 'Domain', '从识别杯子到规划抓取，机器人要做哪些判断？'],
  ['ecology', 'lerobot', '生态地图', 'Ecosystem', '哪些团队、论文和开源工具支撑了这些方法？'],
  ['cognition', 'question', '认知地图', 'Cognition', '哪些判断有证据，哪些假设还需要验证？'],
] as const;

export default function Dispersion({ mapPath, paused }: { mapPath: string; paused: boolean }) {
  const [active, setActive] = useState(0);
  return (
    <section id="lenses" tabIndex={-1} className={s.lenses} aria-labelledby="lens-heading">
      <div className={s.accretion}>
        <AccretionDisk lens={fields[active][0]} paused={paused} />
      </div>
      <div className={s.lensText}>
        <div className={s.kicker} lang="en">
          Perspectives
        </div>
        <h2 id="lens-heading">一个问题，三张地图</h2>
        {fields.map(([lens, focus, title, en, description], i) => (
          <a
            key={lens}
            href={mapPath + '?atlas=g65&lens=' + lens + '&focus=' + focus}
            className={s.lens}
            data-lens={lens}
            data-active={active === i}
            onFocus={() => setActive(i)}
            onPointerEnter={() => setActive(i)}
          >
            <span>0{i + 1}</span>
            <div>
              <strong>{title}</strong> <em lang="en">{en}</em>
              <p>{description}</p>
            </div>
            <ArrowUpRight size={24} strokeWidth={1.4} />
          </a>
        ))}
      </div>
    </section>
  );
}
