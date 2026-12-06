import { useEffect, useRef, useState, type JSX, type PointerEvent } from "react";
import { percentOf } from "../lib/format";
import { accuracy, descend, probability, startCloud, START_WEIGHTS, type Labelled, type Weights } from "../lib/demos/classifier";
import { tr } from "../lib/i18n";
import { svgPoint } from "../lib/svg";

const SKY = "var(--sky)";
const AMBER = "var(--amber)";
const CORAL = "var(--coral)";
const W = 600;
const H = 380;
const CELL = 20;
const toX = (u: number) => W / 2 + (u * W) / 2;
const toY = (v: number) => H / 2 + (v * H) / 2;
const FRAMES = 240;

/** The boundary b + a·u + c·v = 0, drawn along whichever axis it crosses best. */
function boundary([b, a, c]: Weights): [number, number][] | null {
  if (Math.abs(c) > Math.abs(a)) return [-1, 1].map((u) => [toX(u), toY(-(b + a * u) / c)]);
  if (a === 0) return null;
  return [-1, 1].map((v) => [toX(-(b + c * v) / a), toY(v)]);
}

/** A logistic regression that retrains, visibly, each time a point is added. */
export function ClassifierDemo(): JSX.Element {
  const [points, setPoints] = useState<Labelled[]>(startCloud);
  const [weights, setWeights] = useState<Weights>(START_WEIGHTS);
  const [cls, setCls] = useState<0 | 1>(0);
  const live = useRef(weights);

  useEffect(() => {
    let frame = 0;
    let count = 0;
    const step = () => {
      live.current = descend(live.current, points, 6);
      setWeights(live.current);
      if (++count < FRAMES) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [points]);

  const add = (event: PointerEvent<SVGSVGElement>) => {
    const [x, y] = svgPoint(event.currentTarget, event);
    setPoints((all) => [...all, { cls, u: (x - W / 2) / (W / 2), v: (y - H / 2) / (H / 2) }]);
  };

  const reset = () => {
    live.current = START_WEIGHTS;
    setWeights(START_WEIGHTS);
    setPoints(startCloud());
  };

  const cells = [];
  for (let x = 0; x < W; x += CELL) {
    for (let y = 0; y < H; y += CELL) {
      const p = probability(weights, (x + CELL / 2 - W / 2) / (W / 2), (y + CELL / 2 - H / 2) / (H / 2));
      cells.push(
        <rect key={`${x}-${y}`} x={x} y={y} width={CELL - 1} height={CELL - 1}
          fill={p > 0.5 ? AMBER : SKY} opacity={0.03 + Math.abs(p - 0.5) * 0.3} />,
      );
    }
  }
  const line = boundary(weights);

  return (
    <div className="hero-demo panel">
      <svg className="viz clickable" viewBox={`0 0 ${W} ${H}`} onPointerDown={add} role="img"
        aria-label={tr("Classifieur logistique : cliquez pour ajouter un point, la frontière se recalcule", "Logistic classifier: click to add a point, the boundary is recomputed")}>
        {cells}
        {line && <polyline points={line.map((p) => p.join(",")).join(" ")} fill="none" stroke={CORAL} strokeWidth={4} />}
        {points.map((p, i) =>
          p.cls === 1 ? (
            <path key={i} d={`M${toX(p.u)} ${toY(p.v) - 8}l8 14h-16z`} fill={AMBER} />
          ) : (
            <circle key={i} cx={toX(p.u)} cy={toY(p.v)} r={6.5} fill={SKY} />
          ),
        )}
      </svg>
      <div className="demo-bar">
        <span>{tr("Cliquez pour ajouter un point", "Click to add a point")}</span>
        <div className="seg" role="group" aria-label={tr("Classe du prochain point", "Class of the next point")}>
          <button type="button" aria-pressed={cls === 0} onClick={() => setCls(0)}><i className="dot" />{tr("Classe A", "Class A")}</button>
          <button type="button" aria-pressed={cls === 1} onClick={() => setCls(1)}><i className="tri" />{tr("Classe B", "Class B")}</button>
        </div>
        <span className="mono">{tr("Exactitude", "Accuracy")} <b>{percentOf(accuracy(weights, points))}</b></span>
        <button type="button" className="btn small push" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
      </div>
    </div>
  );
}
