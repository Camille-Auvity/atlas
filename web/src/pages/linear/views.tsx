import type { JSX, SVGProps } from "react";
import { Plot } from "../../components/lab/Plot";
import { AMBER, BG, CORAL, curve, cx, cy, MINT, SKY } from "../../components/lab/view";
import { lineRun, type LineChallenge, type LineKnobs } from "../../lib/challenges/regression";
import { lineAt, type Line } from "../../lib/demos/linear";
import type { Point } from "../../lib/demos/penalized";
import { tr } from "../../lib/i18n";
import { HANDLES } from "./settings";

/** The points, a line through them, and what each point misses by. */
export function Cloud({ points, line, squares, rival, axis, handlers, handles = false }: {
  points: Point[]; line: Line; squares: boolean; rival?: Line; axis?: string; handlers?: SVGProps<SVGSVGElement>; handles?: boolean;
}): JSX.Element {
  const grab = handlers ? "grab" : undefined;
  return (
    <>
      <Plot label={tr("Points et droite de régression", "Points and regression line")} handlers={handlers} xName={axis}>
        {points.map((p, i) => {
          const top = Math.min(cy(p.y), cy(lineAt(line, p.x)));
          const side = Math.abs(cy(p.y) - cy(lineAt(line, p.x)));
          return squares
            ? <rect key={i} x={cx(p.x)} y={top} width={side} height={side} fill={CORAL} fillOpacity={0.12} stroke={CORAL} strokeOpacity={0.45} />
            : <line key={i} x1={cx(p.x)} x2={cx(p.x)} y1={top} y2={top + side} stroke={AMBER} strokeWidth={1.5} />;
        })}
        {rival && <polyline points={curve((x) => lineAt(rival, x))} fill="none" stroke={MINT} strokeWidth={2.5} strokeDasharray="7 6" />}
        <polyline points={curve((x) => lineAt(line, x))} fill="none" stroke={CORAL} strokeWidth={3.5} />
        {points.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={points.length > 30 ? 5 : 7} fill={SKY} stroke={BG} strokeWidth={2} cursor={grab} />)}
        {handles && HANDLES.map((x) => <circle key={x} cx={cx(x)} cy={cy(lineAt(line, x))} r={10} fill={BG} stroke={CORAL} strokeWidth={3.5} cursor="grab" />)}
      </Plot>
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("la droite", "the line")}</b></span>
        {rival && <span><i style={{ background: MINT }} /><b>{handles ? tr("moindres carrés", "least squares") : tr("sans le point aberrant", "without the outlier")}</b></span>}
        <span><i style={{ background: SKY }} /><b>{tr("observations", "observations")}</b></span>
        <span><i style={{ background: squares ? CORAL : AMBER }} /><b>{squares ? tr("carrés des erreurs", "squared errors") : tr("erreurs", "errors")}</b></span>
      </div>
    </>
  );
}

/** The chart of a challenge: the data as the knobs leave it, with the line fitted on it. */
export function Challenged({ challenge, knobs }: { challenge: LineChallenge; knobs: LineKnobs }): JSX.Element {
  const run = lineRun(challenge.id, knobs);
  return <Cloud points={run.points} line={run.fit} squares={false} rival={run.clean} axis={run.axis} />;
}
