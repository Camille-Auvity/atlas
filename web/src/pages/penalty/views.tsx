import type { JSX } from "react";
import { CurveChart, PathChart } from "../../components/lab/charts";
import { CURVE_LEGEND, SERIES } from "../../components/lab/view";
import { dataOf, otherRun, penaltyRun, type PenaltyChallenge, type PenaltyKind, type PenaltyKnobs, type Run } from "../../lib/challenges/penalty";
import type { Point } from "../../lib/demos/penalized";
import { POWERS } from "../../lib/demos/penalized";
import { tr } from "../../lib/i18n";

type Sample = { train: Point[]; test: Point[] };

/** The two samples of the selection challenge: which variable each one keeps. */
export function Kept({ one, two }: { one: number[]; two: number[] }): JSX.Element {
  return (
    <div className="panel hand">
      <table aria-label={tr("Variables gardées", "Features kept")}>
        <thead><tr><td />{POWERS.map((k) => <th key={k} scope="col">x<sup>{k}</sup></th>)}</tr></thead>
        <tbody>
          {([[tr("Premier échantillon", "First sample"), one], [tr("Second échantillon", "Second sample"), two]] as const).map(([name, weights]) => (
            <tr key={name}><th scope="row">{name}</th>{weights.map((v, j) => <td key={j}>{v === 0 ? <span className="muted">·</span> : <b>●<span className="sr-only"> {tr("gardée", "kept")}</span></b>}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** The points, the true curve and the curve a fit gives. */
export function CurveView({ sample, run, name }: { sample: Sample; run: Run; name: string }): JSX.Element {
  return (
    <>
      <CurveChart train={sample.train} test={sample.test} model={run.model} weights={run.weights} label={tr(`Points et courbe ajustée par ${name}`, `Points and the curve fitted by ${name}`)} handlers={{}} />
      <div className="legend">{CURVE_LEGEND.map(([color, text], i) => <span key={i}><i style={{ background: color }} /><b>{text}</b></span>)}</div>
    </>
  );
}

/** The coefficients along λ, with the position of the chosen λ. */
export function PathView({ lambdas, path, t, weights, name }: { lambdas: number[]; path: number[][]; t: number; weights: number[]; name: string }): JSX.Element {
  return (
    <>
      <PathChart lambdas={lambdas} path={path} t={t} current={weights} selected={null} label={tr(`Coefficients de ${name} en fonction de λ`, `Coefficients of ${name} as a function of λ`)} handlers={{}} />
      <div className="legend">{POWERS.map((k, j) => <span key={k}><i style={{ background: SERIES[j] }} /><b>x<sup>{k}</sup></b></span>)}</div>
    </>
  );
}

/** The chart of a challenge: the curve its settings give, or the variables each sample keeps. */
export function Challenged({ challenge, knobs, kind, name, exponents }: {
  challenge: PenaltyChallenge; knobs: PenaltyKnobs; kind: PenaltyKind; name: string; exponents: [number, number];
}): JSX.Element {
  const run = penaltyRun(challenge.id, kind, exponents, knobs);
  if (challenge.id === "selection") {
    return (
      <>
        <p className="hint">{tr("Les deux échantillons viennent de la même relation. Un cercle plein : la variable est gardée.", "Both samples come from the same relationship. A filled circle: the feature is kept.")}</p>
        <Kept one={run.weights} two={otherRun(kind, exponents, knobs).weights} />
      </>
    );
  }
  return <CurveView sample={dataOf(challenge.id, knobs)} run={run} name={name} />;
}
