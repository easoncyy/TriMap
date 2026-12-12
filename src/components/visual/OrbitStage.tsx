'use client';

import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import type { KnowledgeNode } from '../../lib/model';
import { orbitFrame, orbitOffset, projectStation } from '../../lib/orbit-projection';
import { Parallax } from './Parallax';
import LunarSphere from './LunarSphere';
import s from './orbit.module.css';

type Props = {
  nodes: KnowledgeNode[];
  index: number;
  paused: boolean;
  select: (index: number) => void;
  read: (id: string) => void;
};

function Prism() {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="30"
      viewBox="0 0 24 30"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth=".55"
    >
      <path d="M12 1 1 18 12 29 23 18Z" fillOpacity=".21" />
      <path d="M1 18 12 1 9 19Z" fill="#eff7ff" fillOpacity=".91" />
      <path d="M12 1 9 19 23 18Z" fillOpacity=".62" />
      <path d="M9 19 12 29 23 18Z" fillOpacity=".37" />
      <path d="M1 18 15 14 12 1 9 19 12 29" fill="none" stroke="white" />
    </svg>
  );
}

export default function OrbitStage({ nodes, index, paused, select, read }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const rotation = useRef(0);
  const controller = useRef<{ go: (to: number) => void } | null>(null);
  const current = useRef({ index, select });
  useLayoutEffect(() => {
    current.current = { index, select };
    controller.current?.go(index);
  }, [index, select]);

  useLayoutEffect(() => {
    const el = root.current!;
    const buttons = Array.from(el.querySelectorAll<HTMLButtonElement>('button'));
    const count = buttons.length;
    const stars = el.querySelector<HTMLElement>('[data-dust]')!;
    const ring = el.querySelector<SVGPathElement>('path[data-ring]')!;
    let frame = orbitFrame(el.clientWidth, el.clientHeight, count);
    let phase = current.current.index,
      target = phase,
      previous = 0,
      raf = 0;
    let drag:
      | { id: number; start: number; from: number; x: number; time: number; speed: number; moved: boolean }
      | undefined;
    let swallow = false;
    let visible = new Set<number>();
    const paint = () => {
      // At most eight projected cards, even for large collections.
      const next = new Set<number>();
      const half = frame.slots / 2;
      for (let n = Math.ceil(phase - half); n < phase + half; n++) {
        const i = ((n % count) + count) % count;
        const p = projectStation(frame, n - phase);
        if (p.opacity < 0.03) continue;
        const card = buttons[i];
        next.add(i);
        if (card.hidden) card.hidden = false;
        // The destination can still be on either flank during inertia.
        // Reserve extra reading width only once the card is near the front.
        card.toggleAttribute('data-front', Math.abs(n - phase) < 0.32);
        card.style.transform =
          'translate3d(' +
          p.x.toFixed(2) +
          'px,' +
          p.y.toFixed(2) +
          'px,0) translate(-50%,-50%) scale(' +
          p.scale.toFixed(3) +
          ')';
        card.style.zIndex = String(12 + Math.round(p.depth * 10));
        card.style.opacity = String(p.opacity);
        card.style.pointerEvents = p.opacity < 0.36 ? 'none' : 'auto';
      }
      for (const i of visible) if (!next.has(i)) buttons[i].hidden = true;
      visible = next;
    };
    const setPhase = (value: number) => {
      rotation.current -= (value - phase) * frame.step;
      phase = value;
      paint();
    };
    const tick = (time: number) => {
      raf = 0;
      const dt = Math.max(1, Math.min(48, time - previous));
      previous = time;
      const delta = target - phase;
      if (drag || paused || Math.abs(delta) < 0.002) {
        setPhase(target);
        return;
      }
      setPhase(phase + delta * (1 - Math.exp(-dt / 110)));
      raf = requestAnimationFrame(tick);
    };
    const schedule = () => {
      if (!raf) {
        previous = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };
    controller.current = {
      go(to) {
        if (drag || !count) return;
        const dest = target + orbitOffset(to - target, count);
        if (dest === target) return;
        target = dest;
        schedule();
      },
    };
    const resize = () => {
      frame = orbitFrame(el.clientWidth, el.clientHeight, count);
      const points = [];
      for (let i = 0; i <= 160; i++) {
        const pt = projectStation(frame, (i * frame.slots) / 160);
        points.push(pt.x.toFixed(1) + ',' + pt.y.toFixed(1));
      }
      ring.setAttribute('d', 'M' + points.join('L') + 'Z');
      paint();
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0 || !count || drag) return;
      swallow = false;
      drag = {
        id: e.pointerId,
        start: e.clientX,
        from: phase,
        x: e.clientX,
        time: e.timeStamp,
        speed: 0,
        moved: false,
      };
      target = phase;
    };
    const move = (e: PointerEvent) => {
      if (!drag) {
        if (!paused && e.pointerType === 'mouse')
          stars.style.transform =
            'translate3d(' + (e.clientX - frame.cx) * -0.024 + 'px,' + e.clientY * -0.026 + 'px,0)';
        return;
      }
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.start;
      if (!drag.moved && Math.abs(dx) < 6) return;
      if (!drag.moved) {
        el.setPointerCapture(e.pointerId);
        el.dataset.dragging = '';
        drag.moved = true;
      }
      const pitch = Math.max(85, frame.rx * frame.step * 0.66);
      const dt = Math.max(5, e.timeStamp - drag.time);
      drag.speed = 0.45 * drag.speed + (0.55 * (drag.x - e.clientX)) / pitch / dt;
      drag.x = e.clientX;
      drag.time = e.timeStamp;
      target = drag.from - dx / pitch;
      schedule();
    };
    const release = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      // Touch implicitly captures the inner card. When its capture transfers
      // to the stage, the child's lostpointercapture bubbles here first.
      if (e.type === 'lostpointercapture' && e.target !== el) return;
      swallow = drag.moved;
      const speed =
        paused || !drag.moved || e.timeStamp - drag.time > 80 || e.type !== 'pointerup' ? 0 : drag.speed;
      target = Math.round(target + Math.max(-2, Math.min(2, speed * 136)));
      drag = undefined;
      delete el.dataset.dragging;
      current.current.select(((target % count) + count) % count);
      schedule();
    };
    const cancelClick = (e: MouseEvent) => {
      if (swallow && e.detail) {
        e.stopPropagation();
        e.preventDefault();
      }
      swallow = false;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('click', cancelClick, true);
    return () => {
      controller.current = null;
      observer.disconnect();
      cancelAnimationFrame(raf);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      el.removeEventListener('lostpointercapture', release);
      el.removeEventListener('click', cancelClick, true);
      for (const card of buttons) card.hidden = true;
    };
  }, [nodes, paused]);

  function keyboard(event: KeyboardEvent) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    root.current?.focus({ preventScroll: true });
    select((index + (event.key === 'ArrowLeft' ? -1 : 1) + nodes.length) % nodes.length);
  }

  return (
    <div
      className={s.stage}
      ref={root}
      role="group"
      tabIndex={0}
      aria-label="月球轨道，左右拖动或使用方向键旋转"
      onKeyDown={keyboard}
    >
      <div data-dust="" className={s.dust} />
      <Parallax lens={nodes[index].lens} paused={paused} />
      <svg className={s.track} aria-hidden="true">
        <path data-ring="" id="orbit-line" fill="none" stroke="currentColor" strokeWidth=".8" />
        <use href="#orbit-line" transform="scale(1.05 1.085)" strokeDasharray="1 7" opacity=".85" />
        <use
          href="#orbit-line"
          transform="scale(.96 .94)"
          strokeDasharray="1 78"
          strokeLinecap="round"
          opacity=".75"
        />
      </svg>
      <div className={s.globe}>
        <LunarSphere paused={paused} variant="map" rotationRef={rotation} />
      </div>
      {nodes.map((node, i) => (
        <button
          key={node.id}
          className={s.card}
          type="button"
          hidden
          data-station={node.id}
          aria-current={i === index ? 'true' : undefined}
          tabIndex={i === index ? 0 : -1}
          onClick={() => read(node.id)}
          title={node.title}
        >
          <Prism />
          <span>
            <small>
              {String(i + 1).padStart(2, '0')}　{node.kind}
            </small>
            <strong>{node.title}</strong>
          </span>
        </button>
      ))}
    </div>
  );
}
