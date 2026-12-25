'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, ChevronDown, MessagesSquare, Send } from 'lucide-react';
import type { Answer } from '../../lib/kimi/answer';
import type { Target } from '../../lib/kimi/context';
import type { Quota } from '../../lib/kimi/quota';
import type { Visit } from '../research/study';
import s from './ask.module.css';

type Props = Target & { onVisit: (visit: Visit) => void };

function suggestion(kind: Target['kind'], id: string) {
  if (kind === 'relation') return '这条关系在什么条件下成立？能设计一个反例吗？';
  if (id === 'task') return '明明识别出了杯子，为什么还会放偏？怎么分辨是哪一步出了问题？';
  if (['latency', 'question', 'experiment', 'feedback'].includes(id))
    return '推理更快就能抓得更稳吗？实验 A 能证明到哪一步？';
  return '这个知识点能解释哪一种抓放失败？还缺什么证据？';
}

export function AskKimi({ kind, id, onVisit }: Props) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState(() => suggestion(kind, id));
  const [quota, setQuota] = useState<Quota>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ question: string; answer: Answer }>();
  const active = useRef<AbortController | null>(null);
  const area = useId();
  const output = useRef<HTMLDivElement>(null);
  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (!open || busy) return;
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const r = await fetch('/api/kimi', { cache: 'no-store', signal: controller.signal });
        const data = await r.json();
        if (controller.signal.aborted) return;
        if (!r.ok || !data.configured) throw Error();
        setQuota(data.quota);
      } catch {
        if (!controller.signal.aborted) {
          setQuota(undefined);
          setError('Kimi 暂不可用，可继续阅读下方的图谱资料。');
        }
      }
    };
    void refresh();
    return () => controller.abort();
  }, [open, busy]);

  async function ask() {
    const text = question.trim();
    if (!text || !quota?.remaining || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError('');
    setResult(undefined);
    try {
      const response = await fetch('/api/kimi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, id, question: text }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (data.quota) setQuota(data.quota);
      if (!response.ok) setError(data.error || '暂时无法回答，请稍后再试。');
      else {
        setResult({ question: text, answer: data.answer });
        requestAnimationFrame(() => output.current?.focus());
      }
    } catch {
      if (!controller.signal.aborted) setError('连接中断，已发出的请求可能已计次。');
    } finally {
      active.current = null;
      setBusy(false);
    }
  }

  const answer = result?.answer;
  return (
    <div className={s.ask}>
      <button
        className={s.toggle}
        type="button"
        aria-expanded={open}
        aria-controls={area}
        onClick={() => {
          if (!open) {
            setError('');
            setQuota(undefined);
          }
          setOpen(!open);
        }}
      >
        <MessagesSquare size={17} aria-hidden /> 问 Kimi
        <span>{busy ? '正在查阅图谱…' : 'AI 研读'}</span>
        <ChevronDown size={16} aria-hidden />
      </button>
      <div id={area} hidden={!open}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void ask();
          }}
        >
          <label htmlFor={area + '-input'}>想核对什么？</label>
          <textarea
            id={area + '-input'}
            value={question}
            maxLength={300}
            required
            rows={3}
            readOnly={busy}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <small>问题和相关公开资料会发送给 Kimi，请勿填写个人信息。请求发出后即计次。</small>
          <div className={s.actions}>
            <span role="status">
              {busy
                ? '正在等待 Kimi 回答…'
                : quota
                  ? '全站剩余 ' + quota.remaining + ' / ' + quota.limit + ' 次'
                  : error
                    ? ''
                    : '正在查询额度…'}
            </span>
            <button type="submit" disabled={busy || !quota?.remaining || !question.trim()}>
              {busy ? '正在研读…' : '提问 · 1 次'} <Send size={14} aria-hidden />
            </button>
          </div>
          {error ? (
            <div role="alert">{error}</div>
          ) : (
            quota?.remaining === 0 && <div role="status">全站额度已用完，仍可查阅图谱与实验。</div>
          )}
        </form>
        {answer && (
          <div className={s.response} tabIndex={-1} ref={output} aria-label="Kimi 回答">
            <small>AI 生成 · 待作者复核</small>
            <strong>{result.question}</strong>
            <p>{answer.answer}</p>
            <strong>证据边界</strong>
            <p>{answer.boundary}</p>
            <strong>下一步怎么验证</strong>
            <p>{answer.test}</p>
            {answer.sources.length ? <strong>对照图谱原文</strong> : <small>未找到直接依据。</small>}
            {answer.sources.map((source) => (
              <details key={source.kind + ':' + source.id}>
                <summary>{source.title}</summary>
                <p>{source.text}</p>
                {source.kind !== 'relation' && !(kind === source.kind && id === source.id) && (
                  <button type="button" onClick={() => onVisit({ kind: source.kind, id: source.id })}>
                    {source.kind === 'experiment' ? '查看实验' : '查看节点'}{' '}
                    <ArrowUpRight size={15} aria-hidden />
                  </button>
                )}
              </details>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
