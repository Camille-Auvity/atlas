import { useEffect, useRef, useState } from "react";

/** How long the pointer must rest on a place before it takes over the preview, in milliseconds. */
export const REST = 150;

/**
 * What a map previews. The first place pointed at shows at once; after that the pointer takes over only
 * where it rests, because on its way down to the preview it crosses other places. Focus shows at once.
 */
export function usePreviewed<T>() {
  const [previewed, setPreviewed] = useState<T | null>(null);
  const waiting = useRef<number | undefined>(undefined);
  const leave = () => window.clearTimeout(waiting.current);
  useEffect(() => () => window.clearTimeout(waiting.current), []);

  return {
    previewed,
    /** Focus has reached a place. */
    show: (next: T) => {
      leave();
      setPreviewed(next);
    },
    /** The pointer is on a place, and moving: every move starts the wait again. */
    point: (next: T) => {
      leave();
      if (previewed === null) setPreviewed(next);
      else if (next !== previewed) waiting.current = window.setTimeout(() => setPreviewed(next), REST);
    },
    leave,
    forget: () => setPreviewed(null),
  };
}
