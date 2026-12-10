import { chartWidth } from "./frame";
import { dmath } from "../../lib/dmath";

// The square plane of the charts whose two axes both run from 0 to 1.

export const PLANE_H = 430;
export const PLANE_L = 52;
export const PLANE_R = 16;
export const PLANE_T = 16;
export const PLANE_B = 44;
export const TICKS = [0, 0.25, 0.5, 0.75, 1];

/** One unit is as long on each axis; the square is centred when the chart is wider than tall. Call it while drawing. */
export function unitPlane(width = chartWidth) {
  const room = width - PLANE_L - PLANE_R;
  const side = Math.min(PLANE_H - PLANE_T - PLANE_B, room);
  const left = PLANE_L + (room - side) / 2;
  return { side, x: (v: number) => left + v * side, y: (v: number) => PLANE_T + (1 - v) * side };
}

/** The first round, even number at or above a positive maximum, so that the middle tick is round too. */
export const niceCeiling = (v: number) => {
  const unit = dmath.pow(10, Math.floor(dmath.log10(v)));
  return Math.ceil(v / unit / 2) * unit * 2;
};
