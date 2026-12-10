import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, LOADING_COLORS, TEXT } from "../../components/lab/view";
import type { Sets } from "../../lib/challenges/pca";
import { rebuildError, scoreOf, varianceAlong, type Pca, type Plane } from "../../lib/demos/pca";
import { num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

const percent = (v: number, digits = 1) => percentOf(v, digits);
const degrees = (v: number) => `${num(v, 0)}°`;

/** What lies beyond the lesson: the idea in plain words, the formulas on the figures of the lesson, and the hand calculation. */
export function Deeper({ plane, angle, model, actual, month, kept, sets }: {
  plane: Plane; angle: number; model: Pca; actual: number[]; month: number; kept: number; sets: Sets;
}): JSX.Element {
  const radians = (angle * Math.PI) / 180;
  const theta = (plane.angle * Math.PI) / 180;
  /** The course's own figures, on the 30 Treasury yields, next to ours. */
  const ours = { shares: sets.usual.shares.slice(0, 3), error: rebuildError(sets.usual, sets.changes, 3) };
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Quand des variables bougent ensemble, elles répètent la même information. L'ACP cherche la direction le long de laquelle les données varient le plus, puis la meilleure direction perpendiculaire, et ainsi de suite.", "When variables move together, they repeat the same information. PCA looks for the direction along which the data vary the most, then the best perpendicular direction, and so on.")}</p>
        <p>{tr("Pour la courbe des taux, les trois premières directions se lisent : toute la courbe monte ou descend (niveau), elle se pentifie (pente), son milieu bouge contre ses extrémités (courbure).", "For the yield curve, the first three directions can be read: the whole curve moves up or down (level), it steepens (slope), its middle moves against its ends (curvature).")}</p>
        <p>{tr("Il n'y a pas de cible, donc pas d'erreur de test pour trancher : on garde les composantes avant que les barres deviennent plates, ou assez pour atteindre une part de variance voulue. C'est un jugement.", "There is no target, so no test error to settle the question: keep the components before the bars go flat, or enough to reach a wanted share of variance. It is a judgment call.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>Var(φ<sup>⊤</sup>x)</>} name={tr("variance des projections", "variance of the projections")} value={num(varianceAlong(plane, angle), plane.big > 20 ? 0 : 2)} color={AMBER} />
          <span>=</span>
          <Term expr={<>φ<sup>⊤</sup>Σ φ</>} name="direction φ" value={`(${num(dmath.cos(radians), 2)}${tr(" ; ", ", ")}${num(dmath.sin(radians), 2)})`} color={TEXT} />
          <span>≤</span>
          <Term expr={<>λ<sub>1</sub></>} name={tr("plus grande valeur propre", "largest eigenvalue")} value={num(plane.big, plane.big > 20 ? 0 : 2)} color={CORAL} />
        </div>
        <p className="muted small-text">{tr("Les poids φ ont une somme des carrés égale à 1, sinon on gonflerait la variance à volonté. La direction est celle de la première étape de la leçon.", "The weights φ have a sum of squares equal to 1, otherwise you could inflate the variance at will. The direction is the one of the lesson’s first step.")}</p>
        <div className="formula panel">
          <Term expr={<>x̂<sub>t</sub></>} name={tr("courbe reconstruite", "rebuilt curve")} value={tr(`mois ${month + 1}`, `month ${month + 1}`)} color={CORAL} />
          <span>= x̄ +</span>
          {[0, 1, 2].map((k) => (
            <Term key={k} expr={<>z<sub>t{k + 1}</sub> φ<sub>{k + 1}</sub></>} name={tr(`score ${k + 1}${k < kept ? "" : ", écarté"}`, `score ${k + 1}${k < kept ? "" : ", discarded"}`)} value={num(scoreOf(model, actual, k), 1)} color={LOADING_COLORS[k]} />
          ))}
        </div>
        <p className="muted small-text">{tr("Chaque score est la somme des écarts du mois à la moyenne, pondérée par les poids de la composante.", "Each score is the sum of the month’s deviations from the mean, weighted by the component’s weights.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Avec deux variables, tout se calcule à partir de la matrice de covariance du nuage affiché.", "With two variables, everything is computed from the covariance matrix of the cloud shown.")}</p>
        <div className="panel hand">
          <table aria-label={tr("Composantes à la main", "Components by hand")}>
            <thead><tr><th scope="col">{tr("Étape", "Step")}</th><th scope="col">{tr("calcul", "calculation")}</th><th scope="col">{tr("résultat", "result")}</th></tr></thead>
            <tbody>
              <tr><th scope="row">{tr("Matrice Σ", "Matrix Σ")}</th><td>{tr("variances a et d, covariance b", "variances a and d, covariance b")}</td><td>a = {num(plane.a, 2)}{tr(" ; ", ", ")}d = {num(plane.d, 2)}{tr(" ; ", ", ")}b = {num(plane.b, 2)}</td></tr>
              <tr><th scope="row">{tr("Valeurs propres", "Eigenvalues")}</th><td>(a + d)/2 ± √(((a − d)/2)² + b²)</td><td>λ₁ = {num(plane.big, 2)}{tr(" ; ", ", ")}λ₂ = {num(plane.small, 2)}</td></tr>
              <tr><th scope="row">{tr("Poids de PC1", "PC1 weights")}</th><td>(cos θ{tr(" ; ", ", ")}sin θ), θ = {degrees(plane.angle)}</td><td>({num(dmath.cos(theta), 2)}{tr(" ; ", ", ")}{num(dmath.sin(theta), 2)})</td></tr>
              <tr><th scope="row">{tr("Part de PC1", "PC1 share")}</th><td>λ₁ / (λ₁ + λ₂)</td><td>{percent(plane.share)}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr("Sur les 30 maturités, les parts du cours, mesurées sur les vrais taux américains de 1985 à 2026, face à celles de notre courbe simulée :", "Across the 30 maturities, the course’s shares, measured on real US rates from 1985 to 2026, next to those of our simulated curve:")}</p>
        <div className="panel hand">
          <table aria-label={tr("Cours et simulation", "Course and simulation")}>
            <thead><tr><th scope="col">{tr("Mesure", "Measure")}</th><th scope="col">{tr("cours", "course")}</th><th scope="col">simulation</th></tr></thead>
            <tbody>
              {[tr("89,0 %", "89.0%"), tr("7,6 %", "7.6%"), tr("2,2 %", "2.2%")].map((course, k) => <tr key={course}><th scope="row">{tr(`Part de PC${k + 1}`, `PC${k + 1} share`)}</th><td>{course}</td><td>{percent(ours.shares[k])}</td></tr>)}
              <tr><th scope="row">{tr("Erreur avec 3 composantes", "Error with 3 components")}</th><td>{tr("2,8 pb", "2.8 bp")}</td><td>{num(ours.error, 1)} {tr("pb", "bp")}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
