import { useEffect, useState } from "react";

/** A run shown one step at a time: `count` steps are drawn, and `play` draws them again from the first. */
export function useReplay(length: number, period = 280) {
  const [count, setCount] = useState(0);
  const [playing, setPlaying] = useState(false);
  const running = playing && count < length;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setCount((c) => c + 1), period);
    return () => clearTimeout(timer);
  }, [running, count, period]);

  return {
    count: Math.min(count, length),
    playing: running,
    /** Shows exactly this many steps, and stops. */
    show: (n: number) => { setPlaying(false); setCount(Math.max(0, Math.min(length, n))); },
    /** Plays the run again from the start. */
    play: () => { setCount(0); setPlaying(true); },
  };
}
