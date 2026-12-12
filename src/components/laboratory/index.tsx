'use client';

import { useState } from 'react';
import { Simulation } from './Simulation';
import { Detection, type DetectionReport } from './Detection';
import type { LaboratoryProps } from '../course-interfaces';
import catalog, { ids } from '../../content/experiments';
import s from './laboratory.module.css';

export type { DetectionReport };
export { Detection, Simulation };
const tabs = { A: '延迟与误差', B: '杯子检测', C: '分辨率' };
type Tab = keyof typeof tabs;
type Props = LaboratoryProps & { report?: DetectionReport };
export function Laboratory(props: Props) {
  return <LaboratoryPreview key={props.experimentId} {...props} />;
}

export function LaboratoryPreview({ experimentId = 'exp-a', report, graph, onLocate }: Partial<Props>) {
  const [tab, select] = useState<Tab>(() =>
    experimentId === ids.B ? 'B' : experimentId === ids.C ? 'C' : 'A',
  );
  const entry = (graph?.research?.experiments ?? catalog.experiments).find((item) => item.id === ids[tab]);
  const nodes = graph?.nodes.filter((n) => entry?.nodeIds.includes(n.id));
  return (
    <section className={s.lab} aria-label="光谱实验室">
      <div className={s.wrap}>
        <header className={s.header}>
          {!graph && <h1>光谱实验室</h1>}
          <nav aria-label="切换实验">
            {(Object.keys(tabs) as Tab[]).map((key) => (
              <button key={key} aria-pressed={key === tab} onClick={() => select(key)}>
                {key}　{tabs[key]}
              </button>
            ))}
          </nav>
          {graph && <span>{tab === 'A' ? '二维模拟 · 待作者复核' : '实拍报告 · 本机读取'}</span>}
        </header>
        {tab === 'A' ? (
          <>
            <div className={s.heading}>
              <h2>推理更快，误差一定更小吗？</h2>
              {!graph && <span>二维模拟 · 待作者复核</span>}
            </div>
            <Simulation />
          </>
        ) : (
          <Detection tab={tab} report={report} />
        )}
        {onLocate && nodes && nodes.length > 0 && (
          <div className={s.links}>
            回到知识图谱
            {nodes.map((n) => (
              <button key={n.id} onClick={() => onLocate(n.id)}>
                {n.title}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
export default Laboratory;
