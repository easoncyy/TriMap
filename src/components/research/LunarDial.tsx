'use client';

import { MoveHorizontal, Play, Pause } from 'lucide-react';
import LunarSphere from '../visual/LunarSphere';
import type { useMotion } from '../visual/ObservatoryFrame';
import styles from './study.module.css';

export default function LunarDial({ motion }: { motion: ReturnType<typeof useMotion> }) {
  const title = motion.still ? '播放动效' : '暂停动效';
  return (
    <div className={styles.dial}>
      <div className={styles.moon}>
        <LunarSphere variant="lab" paused={motion.still} />
      </div>
      <div className={styles.sweep}>
        <MoveHorizontal size={16} aria-hidden="true" />
        {motion.still ? '拖动月球' : '左右轻扫'}
        {!motion.locked && (
          <button aria-label={title} title={title} onClick={motion.toggle}>
            {motion.still ? <Play size={14} /> : <Pause size={14} />}
          </button>
        )}
      </div>
    </div>
  );
}
