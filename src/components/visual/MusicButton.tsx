'use client';

import { RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { useSoundtrack } from './Soundtrack';
import s from './MusicButton.module.css';

const labels = {
  starting: '关闭背景音乐',
  playing: '关闭背景音乐',
  blocked: '开启背景音乐',
  off: '开启背景音乐',
  unavailable: '重新加载背景音乐',
};

export function MusicButton() {
  const { state, toggle } = useSoundtrack();
  const Icon = state === 'unavailable' ? RotateCcw : state === 'starting' ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      data-music={state}
      className={s.music}
      aria-label={labels[state]}
      title={labels[state]}
      onClick={toggle}
    >
      {state === 'playing' ? (
        <svg
          width="22"
          height="22"
          viewBox="0 0 22 22"
          aria-hidden="true"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        >
          <line x1="3" x2="3" y1="9" y2="13" />
          <line x1="7" x2="7" y1="5" y2="17" />
          <line x1="11" x2="11" y1="2" y2="20" />
          <line x1="15" x2="15" y1="6" y2="16" />
          <line x1="19" x2="19" y1="8" y2="14" />
        </svg>
      ) : (
        <Icon size={18} strokeWidth={1.6} aria-hidden="true" />
      )}
    </button>
  );
}
