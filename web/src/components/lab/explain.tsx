import type { JSX } from "react";
import { softThreshold } from "../../lib/demos/penalized";
import { num } from "../../lib/format";
import { Term } from "./Term";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

export type Kind = "ridge" | "lasso" | "elastic";

const squaredResiduals = <>Σ (y<sub>i</sub> − ŷ<sub>i</sub>)<sup>2</sup></>;

/** The objective of the method, with the value of each term at the current fit. */
export function LiveFormula({ kind, n, trainError, weights, lambda, lambdaText, alpha }: {
  kind: Kind; n: number; trainError: number; weights: number[]; lambda: number; lambdaText: string; alpha: number;
}): JSX.Element {
  const error = kind === "ridge" ? n * trainError : trainError / 2;
  const l1 = weights.reduce((s, v) => s + Math.abs(v), 0);
  const l2 = weights.reduce((s, v) => s + v * v, 0);
  const penalty = kind === "ridge" ? l2 : kind === "lasso" ? l1 : alpha * l1 + ((1 - alpha) / 2) * l2;
  return (
    <>
      <div className="formula panel">
        <Term expr="J(w)" name={tr("coût total", "total cost")} value={num(error + lambda * penalty)} color="var(--text)" />
        <span>=</span>
        <Term expr={kind === "ridge" ? squaredResiduals : <>(1/2n) {squaredResiduals}</>} name={tr("erreur", "error")} value={num(error)} color="var(--sky)" />
        <span>+</span>
        <Term expr="λ" name={tr("force", "strength")} value={lambdaText} color="var(--coral)" />
        <span>×</span>
        {kind === "ridge" && <Term expr={<>Σ w<sub>j</sub><sup>2</sup></>} name={tr("pénalité L2", "L2 penalty")} value={num(penalty, 2)} color="var(--mint)" />}
        {kind === "lasso" && <Term expr={<>Σ |w<sub>j</sub>|</>} name={tr("pénalité L1", "L1 penalty")} value={num(penalty, 2)} color="var(--mint)" />}
        {kind === "elastic" && (
          <Term expr={<>α Σ |w<sub>j</sub>| + (1−α)/2 Σ w<sub>j</sub><sup>2</sup></>} name={tr(`mélange, α = ${num(alpha, 2)}`, `blend, α = ${num(alpha, 2)}`)} value={num(penalty, 2)} color="var(--mint)" />
        )}
      </div>
      <p className="muted small-text">
        {tr("Les nombres suivent les curseurs.", "The numbers follow the sliders.")}{" "}
        {kind === "ridge" && <>{tr("Solution exacte : w", "Exact solution: w")} = (Z<sup>T</sup>Z + λI)<sup>−1</sup> Z<sup>T</sup>y.</>}
        {kind === "lasso" && tr(<>Pas de formule fermée : |w| a un coin en zéro. Le calcul avance un coefficient à la fois, par seuillage doux.</>, <>No closed formula: |w| has a corner at zero. The computation goes one coefficient at a time, by soft thresholding.</>)}
        {kind === "elastic" && tr(<>Le calcul avance un coefficient à la fois : seuillage doux par λα, puis division par 1 + λ(1−α).</>, <>The computation goes one coefficient at a time: soft thresholding by λα, then division by 1 + λ(1−α).</>)}
      </p>
    </>
  );
}

const Z1 = 3;
const Z2 = -1.2;

/** A two-variable case small enough to solve on paper, at fixed and current λ. */
export function HandCalculation({ kind, n, lambda, alpha }: { kind: Kind; n: number; lambda: number; alpha: number }): JSX.Element {
  const mix = kind === "lasso" ? 1 : alpha;
  const solve = (z: number, l: number) =>
    kind === "ridge" ? (z * n) / (n + l) : softThreshold(z, l * mix) / (1 + l * (1 - mix));
  const steps = (z: number, l: number) => {
    const raw = tr(String(z).replace(".", ","), String(z)).replace("-", "−");
    if (kind === "ridge") return `${raw} × ${n} / (${n} + ${num(l, 2)})`;
    if (kind === "lasso") return tr(`S(${raw} ; ${num(l, 2)})`, `S(${raw}; ${num(l, 2)})`);
    return tr(`S(${raw} ; ${num(l * mix, 2)}) / ${num(1 + l * (1 - mix), 2)}`, `S(${raw}; ${num(l * mix, 2)}) / ${num(1 + l * (1 - mix), 2)}`);
  };
  const fixed = kind === "ridge" ? n : kind === "lasso" ? 1.5 : 2;
  const rows: [string, number][] = [[tr("sans pénalité", "no penalty"), 0], [`λ = ${num(fixed, 1)}`, fixed], [tr("votre curseur", "your slider"), lambda]];

  return (
    <>
      <p>
        {tr(<>Prenez deux variables standardisées et non corrélées, avec exactement y = 3·z<sub>1</sub> − 1,2·z<sub>2</sub>.</>, <>Take two standardized, uncorrelated features, with exactly y = 3·z<sub>1</sub> − 1.2·z<sub>2</sub>.</>)}{" "}
        {kind === "ridge" && tr(<>Sur {n} observations, Z<sup>T</sup>Z vaut {n} fois l'identité : Ridge multiplie chaque coefficient par {n} / ({n} + λ).</>, <>On {n} observations, Z<sup>T</sup>Z equals {n} times the identity: Ridge multiplies each coefficient by {n} / ({n} + λ).</>)}
        {kind === "lasso" && tr(<>LASSO se résout alors coefficient par coefficient : S(z ; λ) retire λ à la taille de z, et donne zéro si z est plus petit que λ.</>, <>LASSO is then solved one coefficient at a time: S(z; λ) takes λ off the size of z, and gives zero if z is smaller than λ.</>)}
        {kind === "elastic" && tr(<>Elastic Net seuille d'abord par λα, comme LASSO, puis rétrécit en divisant par 1 + λ(1−α), comme Ridge.</>, <>Elastic Net first thresholds by λα, like LASSO, then shrinks by dividing by 1 + λ(1−α), like Ridge.</>)}
      </p>
      <div className="panel hand">
        <table>
          <thead>
            <tr><th scope="col">{tr("Cas", "Case")}</th><th scope="col">w<sub>1</sub></th><th scope="col">w<sub>2</sub></th><th scope="col">{tr("Erreur moyenne", "Mean error")}</th></tr>
          </thead>
          <tbody>
            {rows.map(([name, l]) => {
              const w1 = solve(Z1, l);
              const w2 = solve(Z2, l);
              return (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{steps(Z1, l)} = {num(w1)}</td>
                  <td>{steps(Z2, l)} = {w2 === 0 ? "0" : num(w2)}</td>
                  <td>{num(dmath.pow(Z1 - w1, 2) + dmath.pow(Z2 - w2, 2))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
