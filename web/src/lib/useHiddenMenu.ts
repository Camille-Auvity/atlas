import { useCallback, useEffect, useRef, useState } from "react";

const SECRET = "atlas";
/** Three clicks on the mark within this many milliseconds. */
const QUICK = 900;
/** Where letters are being written: there, « atlas » is only a word. A slider or a checkbox is not such a place. */
const WRITING = 'textarea, select, [contenteditable]:not([contenteditable="false"]), input:not([type="range"]):not([type="checkbox"]):not([type="radio"])';

/** The easter egg: typing the name of the site, or three quick clicks on its mark, shows or hides the menu. */
export function useHiddenMenu() {
  const [open, setOpen] = useState(false);
  const toggle = useCallback(() => setOpen((v) => !v), []);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    let typed = "";
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest(WRITING)) return;
      typed = (typed + e.key.toLowerCase()).slice(-SECRET.length);
      if (typed !== SECRET) return;
      typed = "";
      toggle();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle]);

  const clicks = useRef<number[]>([]);
  const knock = useCallback(() => {
    const now = Date.now();
    clicks.current = [...clicks.current.filter((t) => now - t < QUICK), now];
    if (clicks.current.length < 3) return;
    clicks.current = [];
    toggle();
  }, [toggle]);

  return { open, close, knock };
}
