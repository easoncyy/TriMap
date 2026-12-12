'use client';

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

type State = 'starting' | 'playing' | 'blocked' | 'off' | 'unavailable';
const Music = createContext<{ state: State; toggle: () => void }>({ state: 'off', toggle() {} });
const preference = 'trimap-soundtrack';
const position = 'trimap-mare-position';

export function useSoundtrack() {
  return useContext(Music);
}

// One transport for the whole site, including dialogs and the three maps.
// A fresh tab starts with music on. A manual mute lasts for this tab's visit.
export function Soundtrack({ children }: { children: ReactNode }) {
  const player = useRef<HTMLAudioElement>(null);
  const toggle = useRef(() => {});
  const [state, setState] = useState<State>('starting');

  useEffect(() => {
    const track = player.current!;
    let mode: State = 'starting';
    let enabled = true;
    let request = 0;
    let frame = 0;
    function resumeVisit() {
      // Re-read on history restoration in case another page in this tab muted the track.
      try {
        enabled = sessionStorage.getItem(preference) !== 'off';
      } catch {}
      choose(enabled);
    }
    function restore() {
      try {
        const seconds = Number(sessionStorage.getItem(position));
        if (seconds > 0 && seconds < track.duration) track.currentTime = seconds;
      } catch {}
    }
    function update(next: State) {
      mode = next;
      setState(next);
    }
    function fade(target: number, duration: number) {
      cancelAnimationFrame(frame);
      const from = track.volume;
      const start = performance.now();
      function step(now: number) {
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        track.volume = from + (target - from) * (t * t * (3 - 2 * t));
        if (t < 1) frame = requestAnimationFrame(step);
        else if (!target) track.pause();
      }
      frame = requestAnimationFrame(step);
    }
    function suspend() {
      ++request;
      cancelAnimationFrame(frame);
      track.pause();
      if (track.currentTime > 0) {
        try {
          sessionStorage.setItem(position, String(track.currentTime));
        } catch {}
      }
    }
    async function start() {
      if (document.hidden || !enabled) return;
      const id = ++request;
      cancelAnimationFrame(frame);
      update('starting');
      if (track.error) track.load();
      if (track.paused) track.volume = 0.025;
      try {
        await track.play();
        if (id !== request) return;
        update('playing');
        fade(0.62, 1200);
      } catch (e) {
        if (id !== request) return;
        update(e instanceof DOMException && e.name === 'NotAllowedError' ? 'blocked' : 'unavailable');
      }
    }
    function choose(on: boolean) {
      enabled = on;
      if (enabled) void start();
      else {
        ++request;
        update('off');
        if (track.paused || document.hidden || !track.readyState) suspend();
        else fade(0, 180);
      }
    }
    toggle.current = () => {
      choose(mode !== 'playing' && mode !== 'starting');
      try {
        if (enabled) sessionStorage.removeItem(preference);
        else sessionStorage.setItem(preference, 'off');
      } catch {}
    };
    function unlock(event: Event) {
      if (mode !== 'blocked' || (event.target instanceof Element && event.target.closest('[data-music]'))) return;
      if (event instanceof KeyboardEvent && (event.repeat || event.metaKey || event.ctrlKey || event.altKey)) return;
      // play() must run in the gesture handler itself, before any async work.
      void start();
    }
    function visibility() {
      if (document.hidden) suspend();
      else if (enabled && track.paused && mode !== 'unavailable') void start();
    }
    function error() {
      if (enabled) update('unavailable');
    }
    function interruption() {
      // A system media pause is independent of the saved preference.
      if (mode === 'playing' && track.paused && !document.hidden) {
        cancelAnimationFrame(frame);
        update('off');
      }
    }

    const listeners = new AbortController();
    const { signal } = listeners;
    track.addEventListener('loadedmetadata', restore, { once: true, signal });
    track.addEventListener('error', error, { signal });
    track.addEventListener('pause', interruption, { signal });
    for (const kind of ['click', 'keydown', 'pointerup']) {
      document.addEventListener(kind, unlock, { capture: true, signal });
    }
    document.addEventListener('visibilitychange', visibility, { signal });
    window.addEventListener('pagehide', suspend, { signal });
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) resumeVisit();
    }, { signal });
    resumeVisit();
    return () => {
      listeners.abort();
      suspend();
    };
  }, []);

  return (
    <Music.Provider value={{ state, toggle: () => toggle.current() }}>
      {children}
      <audio ref={player} loop preload="none" hidden src="/audio/mare.mp3" />
    </Music.Provider>
  );
}
