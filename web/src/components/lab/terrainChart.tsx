import { useMemo, type JSX } from "react";
import { altitude, FLAT, gradient, steepness, type Point, type Relief } from "../../lib/demos/mountain";
import { tr } from "../../lib/i18n";
import { OPENING_ANGLE, camera, facets, heights, TILT, TURN, type Angle } from "../../lib/terrain3d";
import { Slider } from "./Controls";
import { chartWidth as W, isNarrow } from "./frame";
import { STEEPEST } from "./mountainCharts";
import { AMBER, BG, CORAL, MUTED, SKY, SURFACE, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

// The relief in three dimensions, read-only: the same ground, the same ball, slope arrow and path as the map,
// seen from an angle that is turned and tilted with two sliders. Each patch is tinted by its altitude (amber
// high, blue low) and darkened where it turns away from the sun; what is nearer is drawn over what is farther.

const SIDE = 40;
/** The most a patch is darkened, in percent of black. */
const DARKEST = 60;
/** How far above the ground the marks ride, in altitude units, and how far in front of their patch they are drawn. */
const LIFT = 0.025;
const FRONT = 0.05;

type Drawn = { depth: number; node: JSX.Element };

const tint = (z: number, shadow: number): string => {
  const share = Math.round(Math.min(0.9, Math.abs(z) * 0.95) * 100);
  const ground = `color-mix(in srgb, ${z < 0 ? SKY : AMBER} ${share}%, ${SURFACE})`;
  const dark = Math.round(shadow * DARKEST);
  return dark > 0 ? `color-mix(in srgb, ${ground}, black ${dark}%)` : ground;
};
const round = (v: number): number => Math.round(v * 10) / 10;

export function Terrain3D({ relief, label, walker, here, path, low, slope = true, angle, onAngle }: {
  relief: Relief;
  label: string;
  /** Where the descent starts. */
  walker: Point;
  /** Where the walker is now along `path`; the slope is drawn there. */
  here?: Point;
  path?: Point[];
  /** The lowest ground of the map, marked with a cross. */
  low?: Point;
  slope?: boolean;
  angle?: Angle;
  onAngle: (next: Angle) => void;
}): JSX.Element {
  const view = angle ?? OPENING_ANGLE;
  const H = isNarrow() ? 300 : 400;
  // The frame is read while drawing, since it changes when the screen crosses the phone breakpoint.
  const width = W;
  const cam = useMemo(() => camera(view, width, H), [view, width, H]);
  const grid = useMemo(() => heights(relief, SIDE), [relief]);
  const ground = useMemo<Drawn[]>(() => facets(grid, SIDE, cam).map((f) => {
    const fill = tint(f.z, f.shadow);
    return {
      depth: f.depth,
      node: <polygon key={`${f.column} ${f.row}`} points={f.corners.map(([px, py]) => `${round(px)},${round(py)}`).join(" ")} fill={fill} stroke={fill} strokeWidth={0.8} strokeLinejoin="round" />,
    };
  }), [grid, cam]);

  /** A point of the ground, lifted a little, on the screen. */
  const on = ([x, y]: Point) => cam(x, y, altitude(relief, x, y) + LIFT);
  const now = here ?? walker;
  const [bx, by, bd] = on(now);
  const marks: Drawn[] = [];

  if (path && path.length > 1) {
    for (let i = 0; i + 1 < path.length; i++) {
      const [x0, y0, d0] = on(path[i]);
      const [x1, y1, d1] = on(path[i + 1]);
      marks.push({ depth: (d0 + d1) / 2 + FRONT, node: <line key={`path ${i}`} data-path x1={x0} y1={y0} x2={x1} y2={y1} stroke={CORAL} strokeWidth={2.6} strokeLinecap="round" /> });
    }
  }
  if (low) {
    const [lx, ly, ld] = on(low);
    marks.push({ depth: ld + FRONT, node: <path key="low" data-low d={`M${lx - 7} ${ly - 7}l14 14m0 -14l-14 14`} stroke={TEXT} strokeWidth={3} fill="none" /> });
  }
  if (path && here) {
    const [sx, sy, sd] = on(walker);
    marks.push({ depth: sd + FRONT, node: <circle key="start" data-start cx={sx} cy={sy} r={8} fill="none" stroke={CORAL} strokeWidth={2.5} /> });
  }
  if (slope) {
    const g = gradient(relief, now[0], now[1]);
    const s = steepness(g);
    if (s < FLAT) {
      marks.push({ depth: bd + FRONT, node: <circle key="slope" data-flat cx={bx} cy={by} r={14} fill="none" stroke={MUTED} strokeWidth={2} strokeDasharray="3 4" /> });
    } else {
      // The arrow runs uphill over the ground, so it leans with the slope: flat on the map, it climbs here.
      const t = Math.min(1, s / STEEPEST);
      const reach = 0.05 + 0.17 * t;
      const tip: Point = [now[0] + (g[0] / s) * reach, now[1] + (g[1] / s) * reach];
      const [tx, ty, td] = on(tip);
      const length = dmath.hypot(tx - bx, ty - by);
      const [ux, uy] = length > 0 ? [(tx - bx) / length, (ty - by) / length] : [0, 0];
      const head = Math.min(7 + 6 * t, length * 0.6);
      const colour = `color-mix(in srgb, ${CORAL} ${Math.round(30 + 70 * t)}%, ${MUTED})`;
      marks.push({
        depth: Math.max(bd, td) + FRONT,
        node: (
          <g key="slope" data-slope style={{ stroke: colour, fill: colour }}>
            <line x1={bx} y1={by} x2={tx - ux * head * 0.6} y2={ty - uy * head * 0.6} strokeWidth={2 + 3.5 * t} strokeLinecap="round" />
            <path d={`M${tx} ${ty}L${tx - ux * head - uy * head * 0.55} ${ty - uy * head + ux * head * 0.55}L${tx - ux * head + uy * head * 0.55} ${ty - uy * head - ux * head * 0.55}Z`} stroke="none" />
          </g>
        ),
      });
    }
  }
  marks.push({ depth: bd + FRONT, node: <circle key="ball" data-ball cx={bx} cy={by} r={8} fill={CORAL} stroke={BG} strokeWidth={2} /> });

  const everything = [...ground, ...marks].sort((a, b) => a.depth - b.depth);

  // The axes start at the south-west corner, as the map's do: east is θ₁, north is θ₂.
  const origin = cam(0, 0, 0);
  const east = cam(0.3, 0, 0);
  const north = cam(0, 0.3, 0);

  return (
    <>
      <svg className="viz" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label} style={{ overflow: "visible" }}>
        {everything.map((item) => item.node)}
        <g stroke={MUTED} strokeWidth={1.6} fill="none" opacity={0.9}>
          <line x1={origin[0]} y1={origin[1]} x2={east[0]} y2={east[1]} />
          <line x1={origin[0]} y1={origin[1]} x2={north[0]} y2={north[1]} />
        </g>
        <text x={east[0] + 6} y={east[1] + 4} fill={MUTED} fontSize={13}>θ₁</text>
        <text x={north[0] + 6} y={north[1] + 4} fill={MUTED} fontSize={13}>θ₂</text>
        {/* The ball again, over everything and half see-through: a ball behind a rim is still found, and is no stronger where it is in view. */}
        <g data-ghost fill="none" stroke={CORAL} opacity={0.5}>
          <circle cx={bx} cy={by} r={12} strokeWidth={1.5} />
          <circle cx={bx} cy={by} r={7} fill={CORAL} stroke="none" />
        </g>
      </svg>
      <div className="view-angle">
        <Slider question={tr("Tourner la vue", "Turn the view")} value={view.turn} output={`${view.turn}${tr(" °", "°")}`} min={TURN.min} max={TURN.max} step={TURN.step}
          onChange={(turn) => onAngle({ ...view, turn })} />
        <Slider question={tr("Incliner la vue", "Tilt the view")} value={view.tilt} output={`${view.tilt}${tr(" °", "°")}`} min={TILT.min} max={TILT.max} step={TILT.step}
          onChange={(tilt) => onAngle({ ...view, tilt })} />
      </div>
    </>
  );
}
