import type { CSSProperties, JSX, ReactNode } from "react";
import { softThreshold } from "../../lib/demos/penalized";
import { fr } from "../../lib/format";

export type Kind = "ridge" | "lasso" | "elastic";

function Term({ expr, name, value, color }: { expr: ReactNode; name: string; value: string; color: string }) {
  return (
    <span className="term" style={{ "--c": color } as CSSProperties}>
      <span className="expr">{expr}</span>
      <small>{name}</small>
      <b>{value}</b>
    </span>
  );
}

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
        <Term expr="J(w)" name="coût total" value={fr(error + lambda * penalty)} color="#edf7f5" />
        <span>=</span>
        <Term expr={kind === "ridge" ? squaredResiduals : <>(1/2n) {squaredResiduals}</>} name="erreur" value={fr(error)} color="#6cc4ff" />
        <span>+</span>
        <Term expr="λ" name="force" value={lambdaText} color="#ff8a6b" />
        <span>×</span>
        {kind === "ridge" && <Term expr={<>Σ w<sub>j</sub><sup>2</sup></>} name="pénalité L2" value={fr(penalty, 2)} color="#5fe0b0" />}
        {kind === "lasso" && <Term expr={<>Σ |w<sub>j</sub>|</>} name="pénalité L1" value={fr(penalty, 2)} color="#5fe0b0" />}
        {kind === "elastic" && (
          <Term expr={<>α Σ |w<sub>j</sub>| + (1−α)/2 Σ w<sub>j</sub><sup>2</sup></>} name={`mélange, α = ${fr(alpha, 2)}`} value={fr(penalty, 2)} color="#5fe0b0" />
        )}
      </div>
      <p className="muted small-text">
        Les nombres suivent les curseurs.{" "}
        {kind === "ridge" && <>Solution exacte : w = (Z<sup>T</sup>Z + λI)<sup>−1</sup> Z<sup>T</sup>y.</>}
        {kind === "lasso" && <>Pas de formule fermée : |w| a un coin en zéro. Le calcul avance un coefficient à la fois, par seuillage doux.</>}
        {kind === "elastic" && <>Le calcul avance un coefficient à la fois : seuillage doux par λα, puis division par 1 + λ(1−α).</>}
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
    const raw = String(z).replace(".", ",").replace("-", "−");
    if (kind === "ridge") return `${raw} × ${n} / (${n} + ${fr(l, 2)})`;
    if (kind === "lasso") return `S(${raw} ; ${fr(l, 2)})`;
    return `S(${raw} ; ${fr(l * mix, 2)}) / ${fr(1 + l * (1 - mix), 2)}`;
  };
  const fixed = kind === "ridge" ? n : kind === "lasso" ? 1.5 : 2;
  const rows: [string, number][] = [["sans pénalité", 0], [`λ = ${fr(fixed, 1)}`, fixed], ["votre curseur", lambda]];

  return (
    <>
      <p>
        Prenez deux variables standardisées et non corrélées, avec exactement y = 3·z<sub>1</sub> − 1,2·z<sub>2</sub>.{" "}
        {kind === "ridge" && <>Sur {n} observations, Z<sup>T</sup>Z vaut {n} fois l'identité : Ridge multiplie chaque coefficient par {n} / ({n} + λ).</>}
        {kind === "lasso" && <>LASSO se résout alors coefficient par coefficient : S(z ; λ) retire λ à la taille de z, et donne zéro si z est plus petit que λ.</>}
        {kind === "elastic" && <>Elastic Net seuille d'abord par λα, comme LASSO, puis rétrécit en divisant par 1 + λ(1−α), comme Ridge.</>}
      </p>
      <div className="panel hand">
        <table>
          <thead>
            <tr><th scope="col">Cas</th><th scope="col">w<sub>1</sub></th><th scope="col">w<sub>2</sub></th><th scope="col">Erreur moyenne</th></tr>
          </thead>
          <tbody>
            {rows.map(([name, l]) => {
              const w1 = solve(Z1, l);
              const w2 = solve(Z2, l);
              return (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td>{steps(Z1, l)} = {fr(w1)}</td>
                  <td>{steps(Z2, l)} = {w2 === 0 ? "0" : fr(w2)}</td>
                  <td>{fr((Z1 - w1) ** 2 + (Z2 - w2) ** 2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
