import { useSyncExternalStore } from "react";

const WIDE = 760;
/** A phone shows a chart about 300 px wide: drawn on 360 units rather than 760, its 12-unit labels stay near 10 px instead of 5. */
const NARROW = 360;
const phone = () => window.matchMedia?.("(max-width: 600px)");

/** Width of the charts' viewBox. Read it while drawing: a copy kept in a module constant goes stale. */
export let chartWidth = WIDE;
export const isNarrow = () => chartWidth === NARROW;

function read(): number {
  chartWidth = phone()?.matches ? NARROW : WIDE;
  return chartWidth;
}

function subscribe(changed: () => void) {
  const list = phone();
  list?.addEventListener("change", changed);
  return () => list?.removeEventListener("change", changed);
}

/** Called once, at the root: every chart below is redrawn when the screen crosses the phone breakpoint. */
export const useChartWidth = (): number => useSyncExternalStore(subscribe, read);
