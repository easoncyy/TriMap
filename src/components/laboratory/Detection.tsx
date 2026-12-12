'use client';
import { useRef, useState } from 'react';
import { FileJson } from 'lucide-react';
import { groups, detectionSchema, type DetectionReport } from '../../content/experiments/report';
import s from './laboratory.module.css';
export type { DetectionReport };

function value(n: number | null, unit = '') {
  return n == null ? '—' : n.toFixed(2) + unit;
}
export function Detection({ tab, report }: { tab: 'B' | 'C'; report?: DetectionReport }) {
  const b = tab === 'B';
  const [local, setLocal] = useState<DetectionReport>();
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const pending = useRef(0);
  const supplied = report?.kind === 'photos' ? detectionSchema.safeParse(report).data : undefined;
  const data = local ?? supplied;
  async function load(file: File) {
    const ticket = ++pending.current;
    setError('');
    setLocal(undefined);
    try {
      if (file.size > 1024 * 1024) throw Error();
      const result = detectionSchema.parse(JSON.parse(await file.text()));
      if (ticket !== pending.current) return;
      if (result.kind === 'fixture') {
        setError('这是流程测试样本，不能用于实拍研究。');
        return;
      }
      setLocal(result);
    } catch {
      if (ticket !== pending.current) return;
      setError('无法读取。请选择实验 B、C 程序生成的完整 summary.json。');
    }
  }
  const rows = data && (b ? data.groups : data.sizes);
  return (
    <div className={s.evidence}>
      <h2>{b ? '遮挡和弱光会让检测器漏掉杯子吗？' : '提高输入分辨率要多等多久？'}</h2>
      <p>
        {b
          ? '同一检测器以 640 px 方形输入识别杯子，置信度门槛为 0.50。预测框与标注框的交并比至少为 0.50 才能一对一匹配。'
          : '复用实验 B 的图片和权重。固定设备和精度，逐档预热，测量 320、480、640、960 px 下的延迟与召回率。'}
      </p>
      <label
        className={s.drop}
        data-dragging={dragging || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const file = e.dataTransfer.files[0];
          if (file) void load(file);
        }}
      >
        <FileJson size={30} strokeWidth={1.25} aria-hidden="true" />
        <span>
          选择或拖入 summary.json<small>实拍报告仅在本机读取，最大 1 MiB</small>
        </span>
        <input
          type="file"
          accept=".json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void load(file);
            e.target.value = '';
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {local && <button onClick={() => setLocal(undefined)}>关闭本地报告</button>}
      {!data || !rows?.length ? (
        <>
          <h3>等待真实拍摄数据</h3>
          <p>建议每组至少拍摄并标注 10 张照片。测试图只用于检查程序流程。</p>
          <ul>
            {Object.entries(groups).map(([k, name]) => (
              <li key={k}>
                {name}
                <code>{k}</code>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p>
            {data.model} · {data.device} · {data.memoryType} · 待作者复核
          </p>
          {!b && (
            <div className={s.bars}>
              {data.sizes.map((r) => (
                <div key={r.size}>
                  <strong>{r.size} px</strong>
                  <label>
                    均值 {value(r.meanMs, ' ms')}
                    <progress value={r.meanMs} max={Math.max(...data.sizes.map((v) => v.meanMs), 1)} />
                  </label>
                  <label>
                    召回 {value(r.recall === null ? null : r.recall * 100, '%')}
                    {r.recall !== null && <progress value={r.recall} max="1" />}
                  </label>
                </div>
              ))}
            </div>
          )}
          <div className={s.table} tabIndex={0} aria-label="指标表，可横向滚动">
            <table>
              <thead>
                <tr>
                  {[
                    b ? '环境' : '边长 px',
                    '照片',
                    '漏检',
                    '误检',
                    '召回率',
                    '平均置信度',
                    '中心误差 px',
                    '均值 ms',
                    'P50 ms',
                    'P95 ms',
                    '内存 MiB',
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={'size' in r ? r.size : r.group}>
                    <th>{'size' in r ? r.size : groups[r.group]}</th>
                    <td>{r.images}</td>
                    <td>{r.fn}</td>
                    <td>{r.fp}</td>
                    <td>{value(r.recall == null ? null : 100 * r.recall, '%')}</td>
                    <td>{value(r.confidence)}</td>
                    <td>{value(r.centerPx)}</td>
                    <td>{value(r.meanMs)}</td>
                    <td>{value(r.p50Ms)}</td>
                    <td>{value(r.p95Ms)}</td>
                    <td>{value(r.memoryMiB)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>中心误差只计算已匹配的杯子，单位为原图像素。横线表示没有可用测量。</p>
        </>
      )}
    </div>
  );
}
