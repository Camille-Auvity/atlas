import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { reading, MAX_DEGREE, scores, startPoints, unseenPoints, type Reading } from "../lib/demos/curve";
import { fitPolynomial } from "../lib/demos/foundations";
import { truth, type Point } from "../lib/demos/penalized";
import { fr } from "../lib/format";
import { svgPoint } from "../lib/svg";

const SKY = "var(--sky)";
const AMBER = "var(--amber)";
const CORAL = "var(--coral)";
const MINT = "var(--mint)";
const LINE = "var(--line)";
const W = 600;
const H = 380;
const SPAN_X = 1.08;
const SPAN_Y = 1.8;
const START_DEGREE = 3;

const toX = (x: number) => W / 2 + (x / SPAN_X) * (W / 2);
const toY = (y: number) => H / 2 - (y / SPAN_Y) * (H / 2);
const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));
const fromPixels = ([px, py]: [number, number]): Point => ({
  x: clamp(((px - W / 2) / (W / 2)) * SPAN_X, 1),
  y: clamp(((H / 2 - py) / (H / 2)) * SPAN_Y, SPAN_Y - 0.05),
});

const GRID = Array.from({ length: 241 }, (_, i) => -SPAN_X + (2 * SPAN_X * i) / 240);
// Far outside the frame the exact height no longer matters: capping it keeps the path drawable.
const path = (f: (x: number) => number) => GRID.map((x) => `${toX(x).toFixed(1)},${toY(clamp(f(x), 10)).toFixed(1)}`).join(" ");

// Each sentence says only what the comparison between degrees shows, whatever points the visitor has placed.
const VERDICT: Record<Reading, string> = {
  rigide: "Trop rigide : un degré plus haut se tromperait moins sur les nouveaux points.",
  juste: "Bon compromis : sur les nouveaux points, aucun degré ne fait nettement mieux.",
  souple: "Trop souple : un degré plus bas se tromperait moins sur les nouveaux points.",
};

const error = (value: number) => (value < 0.001 ? "< 0,001" : fr(value));

/** A polynomial regression refitted at every point added or dragged, and at every change of degree. */
export function CurveDemo(): JSX.Element {
  const [points, setPoints] = useState<Point[]>(startPoints);
  const [degree, setDegree] = useState(START_DEGREE);
  const [reveal, setReveal] = useState(false);
  const [unseen] = useState(unseenPoints);
  const dragged = useRef<number | null>(null);
  const all = useMemo(() => scores(points, unseen), [points, unseen]);
  const model = useMemo(() => fitPolynomial(points, degree), [points, degree]);
  const here = all[degree - 1];
  const verdict = reading(all, degree);

  const down = (event: PointerEvent<SVGSVGElement>) => {
    const [px, py] = svgPoint(event.currentTarget, event);
    const hit = points.findIndex((p) => Math.hypot(toX(p.x) - px, toY(p.y) - py) < 16);
    dragged.current = hit < 0 ? points.length : hit;
    if (hit < 0) setPoints([...points, fromPixels([px, py])]);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const move = (event: PointerEvent<SVGSVGElement>) => {
    const index = dragged.current;
    if (index === null) return;
    const to = fromPixels(svgPoint(event.currentTarget, event));
    setPoints((all) => all.map((p, i) => (i === index ? to : p)));
  };

  const release = () => { dragged.current = null; };

  return (
    <div className="hero-demo panel">
      <svg className="viz clickable draggable" viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label="Régression polynomiale : cliquez pour ajouter un point, glissez pour le déplacer, la courbe se recalcule"
        onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
        {[-1, 0, 1].map((y) => <line key={y} x1={0} x2={W} y1={toY(y)} y2={toY(y)} stroke={LINE} strokeDasharray={y ? "3 6" : undefined} />)}
        <polyline points={path(truth)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 7" opacity={0.8} />
        {points.map((p, i) => <line key={i} x1={toX(p.x)} x2={toX(p.x)} y1={toY(p.y)} y2={toY(clamp(model(p.x), 10))} stroke={AMBER} strokeWidth={2} opacity={0.7} />)}
        {reveal && unseen.map((p, i) => <circle key={i} className="unseen" cx={toX(p.x)} cy={toY(p.y)} r={4} fill="none" stroke={AMBER} strokeWidth={1.5} />)}
        <polyline points={path(model)} fill="none" stroke={CORAL} strokeWidth={4} strokeLinejoin="round" />
        {points.map((p, i) => <circle key={i} className="seen" cx={toX(p.x)} cy={toY(p.y)} r={7} fill={SKY} stroke="var(--bg)" strokeWidth={2} cursor="grab" />)}
      </svg>
      <div className="legend">
        <span><i style={{ background: CORAL }} />votre modèle</span>
        <span><i style={{ background: MINT }} />la vraie courbe</span>
        <span><i style={{ background: AMBER }} />écarts</span>
      </div>
      <label className="demo-slider">
        <span>Degré <output>{degree}</output></span>
        <input type="range" min={1} max={MAX_DEGREE} step={1} value={degree} aria-label="Degré du polynôme"
          onChange={(e) => setDegree(Number(e.target.value))} />
      </label>
      <p className={`demo-verdict ${verdict}`} aria-live="polite">{VERDICT[verdict]}</p>
      <div className="demo-bar">
        <span className="mono">Erreur sur vos points <b>{error(here.train)}</b></span>
        <span className="mono">Sur {unseen.length} points jamais vus <b className="unseen-error">{error(here.test)}</b></span>
        <button type="button" className="btn small" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>Montrer les nouveaux points</button>
        <button type="button" className="btn small push" onClick={() => { setPoints(startPoints()); setDegree(START_DEGREE); setReveal(false); }}>Réinitialiser</button>
      </div>
    </div>
  );
}
