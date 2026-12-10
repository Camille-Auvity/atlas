import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { CORAL, MINT, TEXT } from "../../components/lab/view";
import { fitLine, lineAt, lineLoss, type Line } from "../../lib/demos/linear";
import type { Point } from "../../lib/demos/penalized";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { near } from "./settings";
import { dmath } from "../../lib/dmath";

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper({ points, line }: { points: Point[]; line: Line }): JSX.Element {
  const best = fitLine(points);
  const residuals = points.map((p) => p.y - lineAt(best, p.x));
  const rows = points.slice(0, 5);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("On cherche α et β qui rendent la moyenne des erreurs au carré la plus petite possible : c'est la minimisation du risque empirique avec une perte quadratique. Pour une droite, la solution a une formule exacte, sans tâtonner.",
          "We look for the α and β that make the mean of the squared errors as small as possible: this is empirical risk minimization with a squared loss. For a line, the solution has an exact formula, no trial and error.")}</p>
        <p>{tr("À l'optimum, les résidus ont une somme nulle et ne sont plus corrélés avec x. R² mesure la part des variations de y que la droite reproduit.",
          "At the optimum, the residuals sum to zero and are no longer correlated with x. R² measures the share of the variation in y that the line reproduces.")}</p>
        <p>{tr("Le modèle est linéaire en ses coefficients : x², un logarithme ou une interaction restent permis. En finance, les erreurs sont rarement de variance constante et indépendantes ; la pratique est alors de publier des erreurs types robustes, Newey–West ou au moins White.",
          "The model is linear in its coefficients: x², a logarithm or an interaction are still allowed. In finance, errors rarely have constant variance and are rarely independent; the usual practice is then to report robust standard errors, Newey–West or at least White.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>β̂ = Cov(x, y) / Var(x)</>} name={tr("pente", "slope")} value={num(best.b)} color={CORAL} />
          <span>,</span>
          <Term expr={<>α̂ = ȳ − β̂ x̄</>} name={tr("ordonnée à l'origine", "intercept")} value={num(best.a)} color={MINT} />
          <span>,</span>
          <Term expr={<>(1/n) Σ (y<sub>i</sub> − α − βx<sub>i</sub>)²</>} name={tr("perte de votre droite", "loss of your line")} value={num(lineLoss(points, line))} color={TEXT} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(<>Les moyennes valent x̄ = {num(best.xMean)} et ȳ = {num(best.yMean)}. Voici les 5 premières observations ; les sommes portent sur les {best.n}.</>,
          <>The means are x̄ = {num(best.xMean)} and ȳ = {num(best.yMean)}. Here are the first 5 observations; the sums run over all {best.n}.</>)}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">x</th><th scope="col">y</th><th scope="col">(x − x̄)(y − ȳ)</th><th scope="col">(x − x̄)²</th><th scope="col">{tr("résidu", "residual")}</th></tr></thead>
            <tbody>
              {rows.map((p, i) => (
                <tr key={i}>
                  <td>{num(p.x)}</td><td>{num(p.y)}</td><td>{num((p.x - best.xMean) * (p.y - best.yMean))}</td><td>{num(dmath.pow(p.x - best.xMean, 2))}</td><td>{num(residuals[i])}</td>
                </tr>
              ))}
              <tr><th scope="row">{tr("Sommes", "Sums")}</th><td /><td>{num(best.sxy)}</td><td>{num(best.sxx)}</td><td>{near(residuals.reduce((s, e) => s + e, 0))}</td></tr>
              <tr><th scope="row">{tr("Pente", "Slope")}</th><td colSpan={4}>{num(best.sxy)} / {num(best.sxx)} = {num(best.b)}</td></tr>
              <tr><th scope="row">{tr("Ordonnée", "Intercept")}</th><td colSpan={4}>{num(best.yMean)} − {num(best.b)} × {num(best.xMean)} = {num(best.a)}</td></tr>
              <tr><th scope="row">R²</th><td colSpan={4}>1 − {num(best.ssr)} / {num(best.sst)} = {num(best.r2)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
