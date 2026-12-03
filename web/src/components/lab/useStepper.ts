import { useEffect, useState } from "react";

/** Discrete step-by-step playback: steps 1 to `max`, one every `period` ms at 1×. */
export function useStepper(start: number, max: number, period: number) {
  const [raw, setRaw] = useState(start);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const step = Math.min(raw, max);
  const running = playing && step < max; // the animation ends by itself on the last step

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setRaw(step + 1), period / speed);
    return () => clearTimeout(timer);
  }, [running, step, period, speed]);

  const go = (next: number) => {
    setPlaying(false);
    setRaw(Math.max(1, Math.min(max, next)));
  };

  return {
    step,
    running,
    speed,
    setSpeed,
    go,
    /** Jumps to the last step, even if the number of steps is about to change. */
    end: () => {
      setPlaying(false);
      setRaw(Number.MAX_SAFE_INTEGER);
    },
    stop: () => setPlaying(false),
    toggle: () => {
      if (!running && step >= max) setRaw(1);
      setPlaying(!running);
    },
  };
}
