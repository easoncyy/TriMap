'use client';
import styles from '../research/study.module.css';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { lenses } from '@/lib/model';
import type { Journey } from '../research/study';
import type { Navigation } from '../knowledge/Readers';

type Props = Navigation & {
  journey: Journey;
  index: number;
  onStep: (i: number) => void;
  onExit: () => void;
};
export function JourneyBar({ journey: j, index, onStep, onExit, study, onVisit }: Props) {
  const step = j.steps[index],
    count = j.steps.length;
  const experiments = step
    ? study.experiments(
        [step.nodeId],
        [...(step.node.extension?.experimentIds ?? []), step.experimentId ?? ''],
      )
    : [];
  const reading = step?.node.extension?.referenceIds?.[0];
  return (
    <section
      className={styles.journey}
      data-journey={j.id}
      data-step={index + 1}
      tabIndex={-1}
      aria-label="学习进度"
    >
      <header>
        <strong>{j.title}</strong>
        <select value={index} aria-label="跳至学习站点" onChange={(e) => onStep(Number(e.target.value))}>
          {j.steps.map((s, i) => (
            <option key={s.id} value={i}>
              {i + 1} / {count}　{s.heading || s.node.title}
            </option>
          ))}
          {!step && <option value={count}>已完成 · {count} 站</option>}
        </select>
        <button onClick={onExit}>退出路线</button>
      </header>
      <progress value={step ? index + 1 : count} max={count} aria-label="路线进度" />
      <div aria-live="polite" aria-atomic="true">
        {step ? (
          <>
            <strong>{step.node.title}</strong> · {lenses[step.node.lens].name}
            <p>{step.goal}</p>
            {step.prompt && <p className="study-prompt">{step.prompt}</p>}
          </>
        ) : (
          <>
            <strong>学习总结</strong>
            <p>{j.summary || j.steps.map((s) => s.goal).join(' ')}</p>
            <p>{j.steps.map((s) => s.node.title).join(' · ')}</p>
          </>
        )}
      </div>
      <footer>
        <button disabled={!index} onClick={() => onStep(index - 1)}>
          <ArrowLeft size={15} /> 上一站
        </button>
        <button className="study-primary" onClick={() => (step ? onStep(index + 1) : onExit())}>
          {!step ? '返回自由探索' : index + 1 === count ? '完成学习' : '下一站'} <ArrowRight size={15} />
        </button>
        {step && (
          <button onClick={() => onVisit({ kind: 'node', id: step.nodeId })}>
            <BookOpen size={15} />
            阅读本站
          </button>
        )}
        {step?.edge && (
          <button onClick={() => onVisit({ kind: 'relation', id: step.edge!.id })}>{step.edge.label}</button>
        )}
        {experiments.map((e) => (
          <button key={e.id} onClick={() => onVisit({ kind: 'experiment', id: e.id })}>
            实验 · {e.title}
          </button>
        ))}
        {reading && <button onClick={() => onVisit({ kind: 'reference', id: reading })}>拓展阅读</button>}
        <small>引导问题待作者复核</small>
      </footer>
    </section>
  );
}
