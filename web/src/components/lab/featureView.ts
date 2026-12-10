import type { Row } from "../../lib/demos/cart";
import { chartWidth as FW, isNarrow } from "./frame";
import { AMBER, SKY } from "./view";
import { dmath } from "../../lib/dmath";

// Scales of the (x₁, x₂) unit square shared by the tree and forest fiches.
export { FW };
/** On a phone the frame is nearly as tall as wide, so that the unit square keeps its shape. */
export const fh = () => (isNarrow() ? 360 : 480);
export const FL = 46;
export const FR = 16;
export const FT = 16;
export const FB = 40;
export const fx = (a: number) => FL + a * (FW - FL - FR);
export const fy = (b: number) => FT + (1 - b) * (fh() - FT - FB);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const unitX = (px: number) => clamp((px - FL) / (FW - FL - FR));
export const unitY = (py: number) => clamp(1 - (py - FT) / (fh() - FT - FB));

export const nearestRow = (rows: Row[], px: number, py: number): number =>
  rows.findIndex((r) => dmath.hypot(fx(r.x[0]) - px, fy(r.x[1]) - py) < 14);

/** Amber leans to default, blue to repayment; the paler, the less sure. */
export const tint = (p: number) => ({ fill: p > 0.5 ? AMBER : SKY, fillOpacity: 0.04 + Math.abs(p - 0.5) * 0.62 });

export const NAMES = ["x₁", "x₂"];

export const COLUMNS = 40;
export const LINES = 26;
/** Centres of the cells of a shaded probability map. */
export const CELLS: [number, number][] = Array.from({ length: COLUMNS * LINES }, (_, i) => [
  ((i % COLUMNS) + 0.5) / COLUMNS,
  (Math.floor(i / COLUMNS) + 0.5) / LINES,
]);
