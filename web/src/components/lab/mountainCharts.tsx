import { useId, useMemo, useRef, type JSX, type PointerEvent } from "react";
import { contour, joined } from "../../lib/contour";
import { altitude, FLAT, gradient, steepness, type Point, type Relief } from "../../lib/demos/mountain";
import { tr } from "../../lib/i18n";
import { svgPoint } from "../../lib/svg";
import { FeaturePlane } from "./FeaturePlane";
import { fh, FL, FR, FT, FB, FW, fx, fy, unitX, unitY } from "./featureView";
import { Legend } from "./lossCharts";
import { AMBER, BG, CORAL, MUTED, SKY, TEXT } from "./view";
import { dmath } from "../../lib/dmath";

// The map of a relief seen from above: the ground tinted by its height (amber high,
// blue low), level lines over it, then the walker, its slope and its path.

const SIDE = 40;
const LEVELS = [-1, -0.75, -0.5, -0.25, 0.25, 0.5, 0.75, 1];
const GRAB = 18;
/** The steepness at which the arrow is as long, as thick and as vivid as it gets. */
export const STEEPEST = 3.5;

type Ground = { cells: { column: number; row: number; z: number }[]; lines: { level: number; line: number[][] }[] };

/** The altitude read once on a grid: the tint of each cell and its level lines come from the same values. */
function groundOf(relief: Relief): Ground {
  const values = Array.from({ length: SIDE + 1 }, (_, r) => Array.from({ length: SIDE + 1 }, (_, c) => altitude(relief, c / SIDE, r / SIDE)));
  const cells: Ground["cells"] = [];
  for (let row = 0; row < SIDE; row++) {
    for (let column = 0; column < SIDE; column++) {
      cells.push({ column, row, z: (values[row][column] + values[row][column + 1] + values[row + 1][column] + values[row + 1][column + 1]) / 4 });
    }
  }
  const field = ([x, y]: number[]) => values[Math.round(y * SIDE)][Math.round(x * SIDE)];
  const lines = [0, ...LEVELS].flatMap((level) => joined(contour(field, SIDE, level)).map((line) => ({ level, line })));
  return { cells, lines };
}

/** The slope as an arrow: the steeper, the longer, thicker and more vivid it is. */
function Slope({ at, g }: { at: Point; g: number[] }): JSX.Element {
  const s = steepness(g as [number, number]);
  const [x, y] = [fx(at[0]), fy(at[1])];
  if (s < FLAT) return <circle cx={x} cy={y} r={14} fill="none" stroke={MUTED} strokeWidth={2} strokeDasharray="3 4" />;
  const t = Math.min(1, s / STEEPEST);
  const length = 16 + 62 * t;
  const width = 2 + 3.5 * t;
  const [ux, uy] = [g[0] / s, -g[1] / s];
  const [tipX, tipY] = [x + ux * length, y + uy * length];
  const head = 7 + 6 * t;
  const colour = `color-mix(in srgb, ${CORAL} ${Math.round(30 + 70 * t)}%, ${MUTED})`;
  return (
    <g data-slope style={{ stroke: colour, fill: colour }}>
      <line x1={x} y1={y} x2={tipX - ux * head * 0.6} y2={tipY - uy * head * 0.6} strokeWidth={width} strokeLinecap="round" />
      <path d={`M${tipX} ${tipY}L${tipX - ux * head - uy * head * 0.55} ${tipY - uy * head + ux * head * 0.55}L${tipX - ux * head + uy * head * 0.55} ${tipY - uy * head - ux * head * 0.55}Z`} stroke="none" />
    </g>
  );
}

type Target = { kind: "walker" } | { kind: "bump"; index: number };

/**
 * A relief with a walker on it. The walker is dragged, or the map clicked where it should start;
 * with `bumps`, each summit and basin shows a handle that can be dragged too.
 */
export function MountainMap({ relief, label, walker, onWalker, here, path, bumps, low, slope = true }: {
  relief: Relief;
  label: string;
  /** Where the descent starts: the draggable point. */
  walker: Point;
  onWalker?: (next: Point) => void;
  /** Where the walker is now along `path`; the slope is drawn there. */
  here?: Point;
  path?: Point[];
  bumps?: { selected: number; onSelect: (index: number) => void; onMove: (index: number, x: number, y: number) => void };
  /** The lowest ground of the map, marked with a cross. */
  low?: Point;
  slope?: boolean;
}): JSX.Element {
  const ground = useMemo(() => groundOf(relief), [relief]);
  const soften = useId();
  const target = useRef<Target | null>(null);
  const place = (event: PointerEvent<SVGSVGElement>, t: Target) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    if (t.kind === "walker") onWalker?.([unitX(px), unitY(py)]);
    else bumps?.onMove(t.index, unitX(px), unitY(py));
  };
  const grab = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const near = (p: Point) => dmath.hypot(fx(p[0]) - px, fy(p[1]) - py);
    let best: { t: Target; d: number } | null = onWalker && near(walker) < GRAB ? { t: { kind: "walker" }, d: near(walker) } : null;
    relief.forEach((b, i) => {
      const d = bumps ? near([b.x, b.y]) : Infinity;
      if (d < GRAB && (!best || d < best.d)) best = { t: { kind: "bump", index: i }, d };
    });
    const t: Target | null = best ? best.t : onWalker ? { kind: "walker" } : null;
    if (!t) return;
    if (t.kind === "bump") bumps?.onSelect(t.index);
    target.current = t;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    place(event, t);
  };
  const handlers = onWalker || bumps ? {
    onPointerDown: grab,
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => { if (target.current) place(e, target.current); },
    onPointerUp: () => { target.current = null; },
  } : undefined;

  const now = here ?? walker;
  const g = gradient(relief, now[0], now[1]);
  const cell = (FW - FL - FR) / SIDE;
  const cellH = (fh() - FT - FB) / SIDE;

  return (
    <FeaturePlane label={label} rows={[]} axes={["θ₁", "θ₂"]} handlers={handlers}
      background={
        <>
          {/* The cells are blurred by about their own size: the tint reads as ground, not as a grid. */}
          <filter id={soften} x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation={cell * 0.55} /></filter>
          <g filter={`url(#${soften})`}>
            {ground.cells.map(({ column, row, z }) => (
              <rect key={`${column} ${row}`} x={fx(column / SIDE)} y={fy((row + 1) / SIDE)} width={cell + 0.4} height={cellH + 0.4}
                fill={z < 0 ? SKY : AMBER} fillOpacity={Math.min(0.55, Math.abs(z) * 0.5)} />
            ))}
          </g>
          {ground.lines.map(({ level, line }, i) => (
            <polyline key={i} points={line.map(([a, b]) => `${fx(a)},${fy(b)}`).join(" ")} fill="none"
              stroke={level === 0 ? TEXT : MUTED} strokeWidth={level === 0 ? 1.6 : 1} opacity={level === 0 ? 0.7 : 0.45} />
          ))}
        </>
      }>
      {path && path.length > 1 && (
        <>
          <polyline points={path.map(([a, b]) => `${fx(a)},${fy(b)}`).join(" ")} fill="none" stroke={CORAL} strokeWidth={2.5} />
          {path.map(([a, b], i) => <circle key={i} cx={fx(a)} cy={fy(b)} r={2.6} fill={CORAL} />)}
        </>
      )}
      {slope && <Slope at={now} g={g} />}
      {bumps && relief.map((b, i) => (
        <g key={i} data-bump={i} cursor="grab">
          <circle cx={fx(b.x)} cy={fy(b.y)} r={9} fill={b.height < 0 ? SKY : AMBER} stroke={BG} strokeWidth={2} />
          {bumps.selected === i && <circle cx={fx(b.x)} cy={fy(b.y)} r={15} fill="none" stroke={TEXT} strokeWidth={2.5} />}
        </g>
      ))}
      {low && <path d={`M${fx(low[0]) - 7} ${fy(low[1]) - 7}l14 14m0 -14l-14 14`} stroke={TEXT} strokeWidth={3} />}
      {path && here && <circle cx={fx(walker[0])} cy={fy(walker[1])} r={8} fill="none" stroke={CORAL} strokeWidth={2.5} />}
      <circle data-walker cx={fx(now[0])} cy={fy(now[1])} r={8} fill={CORAL} stroke={BG} strokeWidth={2} cursor={onWalker ? "grab" : undefined} />
    </FeaturePlane>
  );
}

export const MountainLegend = ({ bumps = false, path = false, contours = true }: { bumps?: boolean; path?: boolean; contours?: boolean }): JSX.Element => (
  <Legend entries={[
    [AMBER, tr("sol haut (sommets)", "high ground (peaks)")], [SKY, tr("sol bas (creux)", "low ground (hollows)")],
    ...(contours ? [[MUTED, tr("courbes de niveau", "contour lines")] as [string, string]] : []),
    [CORAL, path ? tr("la descente", "the descent") : tr("la bille et sa pente", "the ball and its slope")],
    ...(bumps ? [[TEXT, tr("croix : point le plus bas", "cross: lowest point")] as [string, string]] : []),
  ]} />
);
