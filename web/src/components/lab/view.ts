import type { Point } from "../../lib/demos/penalized";
import { chartWidth } from "./frame";

// Colours, scales and hit-testing shared by the lab's charts.
export const CORAL = "#ff8a6b";
export const MINT = "#5fe0b0";
export const AMBER = "#ffc857";
export const SKY = "#6cc4ff";
export const TEXT = "#edf7f5";
export const MUTED = "#a3c0bd";
export const LINE = "#234850";
export const BG = "#06161a";
export const SURFACE = "#0d2328";
export const SERIES = [CORAL, MINT, AMBER, SKY, "#f59ac9", "#c3e86b", "#ffa94d", "#8fd9e8", "#e6d3ff"];
/** One colour per group of a clustering, up to twelve. */
export const GROUP_COLORS = [...SERIES, "#b4a7ff", "#d9b38c", "#7fd68a"];
/** The first three principal components. */
export const LOADING_COLORS = [CORAL, MINT, AMBER];
export const CURVE_LEGEND: [string, string][] = [
  [CORAL, "modèle ajusté"], [MINT, "vraie relation"], [SKY, "points d'entraînement"], [AMBER, "points de test"],
];

export const VIEW = { get w() { return chartWidth; }, h: 430, l: 46, r: 16, t: 16, b: 34 };
export const innerW = () => VIEW.w - VIEW.l - VIEW.r;
export const INNER_H = VIEW.h - VIEW.t - VIEW.b;
export const cx = (x: number) => VIEW.l + ((x + 1.08) / 2.16) * innerW();
export const cy = (y: number) => VIEW.t + ((2.1 - y) / 4.2) * INNER_H;
export const dataX = (px: number) => ((px - VIEW.l) / innerW()) * 2.16 - 1.08;
export const dataY = (py: number) => 2.1 - ((py - VIEW.t) / INNER_H) * 4.2;
/** Slider position (0–100) under a horizontal viewBox coordinate of the path chart. */
export const pathPosition = (px: number) => ((px - VIEW.l) / innerW()) * 100;
export const tx = (t: number) => VIEW.l + (t / 100) * innerW();

/** Index of the training point under the pointer, or -1. */
export const nearestPoint = (points: Point[], px: number, py: number): number =>
  points.findIndex((p) => Math.hypot(cx(p.x) - px, cy(p.y) - py) < 16);

/**
 * Where a note beside a vertical line starts: on the roomier side, and never
 * past either end of the plot. A character is about 7.2 units wide at size 12.
 */
export function noteStart(text: string, at: number, from: number, to: number): number {
  const width = text.length * 7.2;
  const wanted = at > (from + to) / 2 ? at - 6 - width : at + 6;
  return Math.max(from + 2, Math.min(wanted, to - width));
}

export const join = (points: [number, number][]) => points.map((p) => p.join(",")).join(" ");
export const symlog = (v: number) => Math.sign(v) * Math.log10(1 + Math.abs(v));

const XS = Array.from({ length: 241 }, (_, i) => -1.08 + (2.16 * i) / 240);

/** A function drawn across the plot, held within reach of the visible area. */
export const curve = (f: (x: number) => number): string =>
  join(XS.map((x) => [cx(x), Math.max(-999, Math.min(999, cy(f(x))))]));
