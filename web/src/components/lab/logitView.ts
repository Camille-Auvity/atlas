import { SPREAD, type Obs } from "../../lib/demos/logit";
import { chartWidth as W } from "./frame";
import { dmath } from "../../lib/dmath";

// Scales and hit-testing of the logistic fiche's chart.
export { W };
export const H = 430;
export const L = 46;
export const R = 16;
export const T = 16;
export const B = 40;
export const LOW = SPREAD.min - 0.2;
export const HIGH = SPREAD.max + 0.2;

export const sx = (s: number) => L + ((s - LOW) / (HIGH - LOW)) * (W - L - R);
export const py = (p: number) => T + ((1.25 - p) / 1.5) * (H - T - B);
export const dataSpread = (x: number) => LOW + ((x - L) / (W - L - R)) * (HIGH - LOW);
export const dataProbability = (y: number) => 1.25 - ((y - T) / (H - T - B)) * 1.5;
/** A small fixed offset, so months with the same outcome do not hide each other. */
export const height = (o: Obs, i: number) => py(o.y + (((i * 7) % 9) - 4) * 0.018);
export const nearestObs = (obs: Obs[], x: number, y: number): number =>
  obs.findIndex((o, i) => dmath.hypot(sx(o.s) - x, height(o, i) - y) < 13);
