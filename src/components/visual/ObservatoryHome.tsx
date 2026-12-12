'use client';
import { course } from '../../lib/course';
import s from './observatory.module.css';

import { useEffect, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Orbit,
  Network,
  BookOpen,
  FlaskConical,
  Menu,
  X,
  Telescope,
  Compass,
  Route,
  Library,
} from 'lucide-react';
import Dispersion from './Dispersion';
import { Mark, MotionButton, useMotion } from './ObservatoryFrame';
import { countPublished, type ObservatoryCounts } from './metrics';

type Props = {
  loadCounts?: (signal: AbortSignal) => Promise<ObservatoryCounts>;
  reducedMotion?: boolean;
  mapPath?: string;
  counts?: ObservatoryCounts;
  cupJourney?: string;
};
const metrics = [
  ['nodes', '知识节点', Orbit],
  ['relations', '研究关系', Network],
  ['papers', '引用论文', BookOpen],
  ['experiments', '实验报告', FlaskConical],
] as const;

export default function ObservatoryHome({
  reducedMotion,
  loadCounts,
  mapPath = '/map/',
  counts,
  cupJourney = 'journey-cup',
}: Props) {
  const motion = useMotion(reducedMotion);
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState(counts);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (counts) return;
    setFailed(false);
    const controller = new AbortController();
    const request = async (url: string) => {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw Error('Unavailable');
      return response.json();
    };
    const pending = loadCounts
      ? loadCounts(controller.signal)
      : request('/api/atlas?id=g65').then(countPublished);
    pending
      .then((value) => {
        if (!controller.signal.aborted) setStats(value);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [counts, loadCounts]);
  const map = mapPath + '?atlas=g65&lens=domain&focus=task';
  const research = mapPath + '?atlas=g65&study=research';
  return (
    <div
      data-still={motion.still || undefined}
      className={s['observatory-home']}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setOpen(false);
      }}
    >
      <a href="#start" className={s['obs-skip']}>
        跳至学习入口
      </a>
      <header className={s['obs-header']}>
        <a className={s['obs-brand']} href="/">
          <Mark />
          <span>
            {course.title}
            <small>AN OBSERVATORY OF KNOWLEDGE</small>
          </span>
        </a>
        <nav id="obs-nav" aria-label="主导航" data-open={open}>
          <a href="/" aria-current="page">
            <Compass size={15} /> 首页
          </a>
          <a href={mapPath + '?atlas=g65&study=journeys'}>
            <Route size={15} />
            学习路线
          </a>
          <a href={map}>
            <Orbit size={15} />
            知识星图
          </a>
          <a href={mapPath + '?atlas=g65&study=lab'}>
            <FlaskConical size={15} />
            实验室
          </a>
          <a href={research}>
            <Library size={15} />
            研究档案
          </a>
        </nav>
        <div className={s['obs-utilities']}>
          <MotionButton {...motion} />
          <button
            aria-label={open ? '关闭导航' : '打开导航'}
            aria-expanded={open}
            aria-controls="obs-nav"
            className={s['obs-menu']}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </header>
      <main className={s['hero']} data-enter="" aria-labelledby="home-heading">
        <div className={s['hero-text']}>
          <h1 id="home-heading">{course.subtitle}</h1>
          <p className={s['obs-question']}>{course.question}</p>
        </div>
        <Dispersion mapPath={mapPath} />
        <div className={s['obs-actions']} id="start" tabIndex={-1}>
          <a
            className={s['obs-start']}
            href={mapPath + '?atlas=g65&journey=' + encodeURIComponent(cupJourney) + '&step=1'}
          >
            从一个杯子开始 <ArrowRight size={19} />
          </a>
          <a className={s['obs-atlas']} href={map}>
            <Orbit size={18} />
            探索知识星图
          </a>
          <a className={s['obs-research']} href={research}>
            查看我们的研究 <ArrowUpRight size={16} />
          </a>
        </div>
      </main>
      <footer className={s['obs-footer']}>
        <dl aria-label="研究规模">
          {metrics.map(([key, name, Icon]) => (
            <div key={key}>
              <dt>
                <Icon size={18} />
                {name}
              </dt>
              <dd>{(counts ?? stats)?.[key] ?? '—'}</dd>
            </div>
          ))}
        </dl>
        {failed ? (
          <span role="status">图谱数据暂不可用</span>
        ) : (
          <div className={s['obs-credit']}>
            <Telescope size={24} />
            {course.group}
          </div>
        )}
      </footer>
    </div>
  );
}
