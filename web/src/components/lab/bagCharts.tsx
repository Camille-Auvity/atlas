import { type JSX } from "react";
import { average, MONTHS, SHOWN, TRAIN, truth, type Model, type Resampling } from "../../lib/demos/bagging";
import { Frame } from "./neuronCharts";
import { niceCeiling } from "./unitPlane";
import { AMBER, BG, CORAL, MINT, MUTED, SKY, TEXT } from "./view";
import { tr } from "../../lib/i18n";

/** How many times each client enters the draw looked at; a default has a thick amber edge. */
export function DrawnClients({ sample, times }: { sample: number[]; times: number[] }): JSX.Element {
  const shown = Math.min(40, sample.length);
  return (
    <ul className="draws" aria-label={tr(`Combien de fois sont tirés les ${shown < sample.length ? `${shown} premiers ` : `${shown} `}clients`, `How many times each of the ${shown < sample.length ? `first ${shown} ` : `${shown} `}clients is drawn`)}>
      {times.slice(0, shown).map((k, i) => (
        <li key={i} className={`${sample[i] ? "bad" : ""}${k === 0 ? " out" : ""}`}>{k}<span className="sr-only">{tr(" fois", k === 1 ? " time" : " times")}{sample[i] ? tr(", défaut", ", default") : ""}</span></li>
      ))}
    </ul>
  );
}

const TICKS = [0.1, 0.05, 0.02, 0.01];

/** The share of defaults found by each draw, counted by bins of whole clients. */
export function Estimates({ found, label }: { found: Resampling; label: string }): JSX.Element {
  const n = found.sample.length;
  const lo = Math.max(0, found.observed - 4 * found.formula);
  const hi = found.observed + 4 * found.formula;
  const wide = Math.max(1, Math.round(((hi - lo) * n) / 32));
  const first = Math.round(lo * n);
  const bins = new Map<number, number>();
  for (const e of found.estimates) {
    const bin = Math.floor((Math.round(e * n) - first) / wide);
    bins.set(bin, (bins.get(bin) ?? 0) + 1);
  }
  const top = niceCeiling(Math.max(...bins.values()));
  const step = TICKS.find((t) => (hi - lo) / t >= 3) ?? 0.005;
  const xTicks: number[] = [];
  for (let k = Math.ceil(lo / step); k * step <= hi; k++) xTicks.push(Math.round(k * step * 1000) / 1000);
  return (
    <Frame xs={[lo, hi]} ys={[0, top]} xTicks={xTicks} yTicks={[0, top / 2, top]} across={tr("part de défauts d’un tirage", "share of defaults in a draw")} label={label}>
      {(x, y) => (
        <>
          {[...bins].map(([bin, count]) => {
            const from = (first + bin * wide - 0.5) / n;
            return <rect key={bin} data-bin x={x(from) + 0.5} width={Math.max(1, x(from + wide / n) - x(from) - 1)} y={y(count)} height={y(0) - y(count)} fill={SKY} />;
          })}
          <line x1={x(found.observed)} x2={x(found.observed)} y1={y(0)} y2={y(top)} stroke={TEXT} strokeWidth={1.5} />
          {[-1, 1].map((side) => (
            <line key={side} data-formula x1={x(found.observed + side * found.formula)} x2={x(found.observed + side * found.formula)} y1={y(0)} y2={y(top)} stroke={AMBER} strokeWidth={2} strokeDasharray="7 4" />
          ))}
          {/* The spread of the draws is a bar across: when it agrees with the formula, its ends reach the dashes without hiding them. */}
          <path data-spread fill="none" stroke={CORAL} strokeWidth={3}
            d={`M${x(found.observed - found.spread)} ${y(top * 0.86)}v12m0 -6H${x(found.observed + found.spread)}m0 -6v12`} />
        </>
      )}
    </Frame>
  );
}

const ALONG = Array.from({ length: 241 }, (_, i) => i / 240);
const path = (f: (v: number) => number, x: (v: number) => number, y: (v: number) => number) => ALONG.map((v) => `${x(v)},${y(f(v))}`).join(" ");
const AXES = { xs: [0, 1] as [number, number], ys: [-2, 2] as [number, number], xTicks: [0, 0.25, 0.5, 0.75, 1], yTicks: [-2, -1, 0, 1, 2], across: "x" };

/** The points, the curve they come from, a few of the models fitted on draws, and the average of all. */
export function Fits({ models, label, single }: { models: Model[]; label: string; single?: Model }): JSX.Element {
  const mean = average(models);
  return (
    <Frame {...AXES} label={label}>
      {(x, y) => (
        <>
          {TRAIN.map((p, i) => <circle key={i} cx={x(p.x)} cy={y(p.y)} r={3.5} fill={SKY} stroke={BG} strokeWidth={1} />)}
          {models.slice(0, 5).map((m, i) => <polyline key={i} data-one points={path(m, x, y)} fill="none" stroke={MUTED} strokeWidth={1} opacity={0.65} />)}
          <polyline points={path(truth, x, y)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="7 5" />
          {single && <polyline data-single points={path(single, x, y)} fill="none" stroke={AMBER} strokeWidth={1.8} />}
          <polyline data-average points={path(mean, x, y)} fill="none" stroke={CORAL} strokeWidth={3} />
        </>
      )}
    </Frame>
  );
}

/** The curves of the first samples, the mean over all of them, and the truth. */
export function SampleCurves({ curves, centre, grid, label }: { curves: number[][]; centre: number[]; grid: number[]; label: string }): JSX.Element {
  return (
    <Frame {...AXES} label={label}>
      {(x, y) => {
        const line = (values: number[]) => grid.map((v, k) => `${x(v)},${y(values[k])}`).join(" ");
        return (
          <>
            {curves.slice(0, SHOWN).map((c, i) => <polyline key={i} data-curve points={line(c)} fill="none" stroke={SKY} strokeWidth={1} opacity={0.3} />)}
            <polyline points={line(centre)} fill="none" stroke={CORAL} strokeWidth={2.8} />
            <polyline points={path(truth, x, y)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="7 5" />
          </>
        );
      }}
    </Frame>
  );
}

/** A monthly series; with `every`, an upright where one block ends and the next begins. */
export function Months({ values, label, colour, every }: { values: number[]; label: string; colour: string; every?: number }): JSX.Element {
  const seams = every && every >= 6 ? Array.from({ length: Math.floor((MONTHS - 1) / every) }, (_, k) => (k + 1) * every) : [];
  return (
    <Frame xs={[0, MONTHS - 1]} ys={[-3.5, 3.5]} xTicks={[0, 60, 120, 180]} yTicks={[-3, 0, 3]} across={tr("mois", "month")} label={label}>
      {(x, y) => (
        <>
          {seams.map((at) => <line key={at} data-seam x1={x(at - 0.5)} x2={x(at - 0.5)} y1={y(-3.5)} y2={y(3.5)} stroke={MUTED} strokeWidth={0.8} strokeDasharray="3 4" opacity={0.6} />)}
          <polyline fill="none" stroke={colour} strokeWidth={1.6} points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
        </>
      )}
    </Frame>
  );
}
