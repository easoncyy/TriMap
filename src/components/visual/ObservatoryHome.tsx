'use client';

import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight, Menu, X } from 'lucide-react';
import { ideal, sample } from '../../content/experiments/simulation';
import { course } from '../../lib/course';
import { Mark, MotionButton, useMotion } from './ObservatoryFrame';
import { countPublished, type ObservatoryCounts } from './metrics';
import Atmosphere from './Atmosphere';
import Dispersion from './Dispersion';
import s from './observatory.module.css';

type Props = {
  loadCounts?: (signal: AbortSignal) => Promise<ObservatoryCounts>;
  reducedMotion?: boolean;
  mapPath?: string;
  counts?: ObservatoryCounts;
  cupJourney?: string;
};
const metrics = [
  ['nodes', '知识节点'],
  ['relations', '研究关系'],
  ['papers', '引用论文'],
  ['experiments', '实验报告'],
] as const;

// The same noiseless, constant-velocity preset used by the laboratory.
// This preview is local. It never saves a run or changes a learner's settings.
function DelayPreview() {
  const [inference, setInference] = useState(ideal.inference);
  const snapshot = sample({ ...ideal, inference }, 0);
  return (
    <div className={s.preview} role="group" aria-label="二维模拟，匀速直线，无噪声">
      <div className={s.readout}>
        <div>
          <span>总延迟</span>
          <b>{snapshot.latencyMs}</b> ms
        </div>
        <ArrowRight size={26} strokeWidth={1.25} aria-hidden="true" />
        <div>
          <span>位置误差</span>
          <output htmlFor="inference">{snapshot.error.toFixed(0)}</output> mm
        </div>
      </div>
      <div className={s.adjust}>
        <label htmlFor="inference">推理延迟</label>
        <span>{inference} ms</span>
      </div>
      <input
        type="range"
        min={0}
        max={300}
        step={5}
        value={inference}
        id="inference"
        aria-valuetext={inference + ' 毫秒'}
        style={{ '--progress': inference / 3 + '%' } as React.CSSProperties}
        onChange={(e) => setInference(e.currentTarget.valueAsNumber)}
      />
      <small>二维模拟 · 无噪声 · 采集与通信共 {ideal.capture + ideal.communication} ms</small>
    </div>
  );
}

function Statistics({ counts, loadCounts }: Pick<Props, 'counts' | 'loadCounts'>) {
  const [stats, setStats] = useState(counts);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (counts) return;
    setFailed(false);
    const controller = new AbortController();
    const request = async () => {
      const response = await fetch('/api/atlas?id=g65', { signal: controller.signal });
      if (!response.ok) throw Error('Unavailable');
      return countPublished(await response.json());
    };
    const pending = loadCounts ? loadCounts(controller.signal) : request();
    pending
      .then((value) => {
        if (!controller.signal.aborted) setStats(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [counts, loadCounts]);
  if (failed) return <span role="status">图谱数据暂不可用</span>;
  return (
    <dl aria-label="研究规模" className={s.metrics}>
      {metrics.map(([key, name]) => (
        <div key={key}>
          <dt>{name}</dt>
          <dd>{(counts ?? stats)?.[key] ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function ObservatoryHome({
  reducedMotion,
  loadCounts,
  mapPath = '/map/',
  counts,
  cupJourney = 'journey-cup',
}: Props) {
  const motion = useMotion(reducedMotion);
  const [open, setOpen] = useState(false);
  const [arrived, setArrived] = useState(false);
  const scrollToSection = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(event.currentTarget.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: motion.still ? 'instant' : 'smooth' });
  };
  const menu = useRef<HTMLButtonElement>(null);
  const base = mapPath + '?atlas=g65';
  const map = base + '&lens=domain&focus=task';
  const lab = base + '&study=lab';
  const research = base + '&study=research';

  return (
    <div
      id="top"
      tabIndex={-1}
      data-arrived={arrived || undefined}
      data-still={motion.still || undefined}
      className={s['observatory-home']}
    >
      <a href="#start" className={s.skip}>
        跳至学习入口
      </a>
      <header
        className={s.header}
        data-open={open}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            setOpen(false);
            menu.current?.focus();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
        }}
      >
        <a className={s.brand} href="/" aria-label={course.title}>
          <Mark /> TriMap <span>光谱</span>
        </a>
        <div className={s.utilities}>
          <MotionButton {...motion} />
          <button
            className={s.menu}
            type="button"
            ref={menu}
            aria-label={open ? '关闭导航' : '打开导航'}
            aria-expanded={open}
            aria-controls="obs-nav"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        <nav id="obs-nav" aria-label="主导航" onClick={() => setOpen(false)}>
          <a href="/" aria-current="page">
            首页
          </a>
          <a href={map}>知识星图</a>
          <a href={base + '&study=journeys'}>学习路线</a>
          <a href={lab}>实验室</a>
          <a href={research}>研究档案</a>
        </nav>
      </header>
      <main>
        <section className={s.hero} aria-labelledby="home-heading" onPointerDown={() => setOpen(false)}>
          <Atmosphere paused={motion.still} />
          <div className={s.text}>
            <div className={s.eyebrow}>
              <i aria-hidden="true" />
              {course.group}
            </div>
            <h1 id="home-heading" aria-label={course.title} onAnimationEnd={() => setArrived(true)}>
              <span className={s.word}>TriMap</span>
            </h1>
            <p className={s.subject}>{course.subtitle}</p>
            <p className={s.question}>{course.question}</p>
            <div id="start" className={s.actions} tabIndex={-1}>
              <a href={map} className={s.start}>
                探索知识星图 <ArrowUpRight size={19} />
              </a>
              <a href={base + '&journey=' + encodeURIComponent(cupJourney) + '&step=1'}>
                从一个杯子开始 <ArrowRight size={19} />
              </a>
            </div>
          </div>
          <div className={s.horizon}>
            <a href="#lenses" onClick={scrollToSection} className={s.down} aria-label="向下探索三张地图">
              <span>
                <ArrowDown size={18} />
              </span>
              向下探索
            </a>
            <Statistics counts={counts} loadCounts={loadCounts} />
          </div>
        </section>
        <Dispersion mapPath={mapPath} paused={motion.still} />
        <section className={s.research} aria-labelledby="research-heading">
          <div>
            <div className={s.kicker} lang="en">
              Research
            </div>
            <h2 id="research-heading">慢半拍，会差多远？</h2>
            <p>
              杯子以每秒 {ideal.speed} 毫米的速度沿直线移动。若机器人仍按上次看到的位置伸手，它会偏离多少？
            </p>
            <div className={s.actions}>
              <a href={lab} className={s.start}>
                进入实验室 <ArrowUpRight size={19} />
              </a>
              <a href={research}>
                查看我们的研究 <ArrowRight size={19} />
              </a>
            </div>
          </div>
          <DelayPreview />
        </section>
      </main>
      <footer className={s.footer}>
        <a href="/" className={s.brand}>
          <Mark />
          {course.title}
        </a>
        <span>{course.group}</span>
        <a href="#top" onClick={scrollToSection} aria-label="返回顶部">
          <ArrowUp size={19} />
        </a>
      </footer>
    </div>
  );
}
