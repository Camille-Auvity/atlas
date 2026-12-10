import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { SHAPE, trainOf } from "../../lib/challenges/discriminant";
import { fit, logDet, mahalanobis2, score, type Kind, type Pt } from "../../lib/demos/discriminant";
import { dmath } from "../../lib/dmath";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { percent } from "./settings";

const POINTS = trainOf(SHAPE.world, SHAPE.seed, SHAPE.n, SHAPE.n);
/** Four points to classify by hand: one near the common centre, and three further out. */
const PROBES: Pt[] = [[0.5, 0.5], [0.3, 0.65], [0.72, 0.4], [0.5, 0.82]];

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper({ kind }: { kind: Kind }): JSX.Element {
  const model = fit(POINTS, kind);
  const withDet = kind === "qda";
  const sizes = [POINTS.filter((r) => r.y === 0).length, POINTS.filter((r) => r.y === 1).length];
  const probe = PROBES[1];
  const rows = PROBES.map((p) => {
    const d = [0, 1].map((k) => mahalanobis2(p, model.means[k], model.covs[k]));
    const s = [0, 1].map((k) => score(p, model.means[k], model.covs[k], model.priors[k], withDet));
    return { p, d, s, answer: s[1] > s[0] ? 1 : 0 };
  });
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("On suppose que chaque classe est un nuage gaussien : une moyenne μ et une covariance Σ, qui dit la taille et l’inclinaison du nuage. Pour un point x, on calcule la probabilité de chaque classe avec la règle de Bayes, et on donne x à la plus probable. Comme on ne compare que des probabilités, on peut comparer leurs logarithmes : c’est le score δ.",
          "Each class is assumed to be a Gaussian cloud: a mean μ and a covariance Σ, which tells the size and tilt of the cloud. For a point x, the probability of each class is computed with Bayes’ rule, and x is given to the most probable. Since only probabilities are compared, their logarithms can be compared: that is the score δ.")}</p>
        <p>{tr("Le score a trois morceaux : le logarithme de la probabilité a priori de la classe ; moins un demi du logarithme du déterminant de Σ, qui pénalise les gros nuages (ils étalent leur probabilité) ; et moins un demi du carré de la distance de Mahalanobis, qui compte la distance en unités du nuage.",
          "The score has three pieces: the logarithm of the prior probability of the class; minus half the logarithm of the determinant of Σ, which penalizes large clouds (they spread their probability thin); and minus half the squared Mahalanobis distance, which counts the distance in units of the cloud.")}</p>
        <p>{tr("Si les deux classes ont la même Σ (LDA), le morceau en déterminant est le même des deux côtés, et le terme en x² aussi : il reste une fonction affine de x, donc une frontière droite. Avec une Σ par classe (QDA), le terme en x² ne s’annule plus : la frontière est une conique.",
          "If both classes have the same Σ (LDA), the determinant piece is the same on both sides, and so is the x² term: what remains is an affine function of x, hence a straight boundary. With one Σ per class (QDA), the x² term no longer cancels: the boundary is a conic.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p className="muted small-text">{tr(`Le point (${num(probe[0], 2)} ; ${num(probe[1], 2)}), pour la seconde classe, avec ${kind === "lda" ? "LDA" : "QDA"} sur les nuages de formes différentes.`, `The point (${num(probe[0], 2)}; ${num(probe[1], 2)}), for the second class, with ${kind === "lda" ? "LDA" : "QDA"} on the clouds of different shapes.`)}</p>
        <div className="formula panel">
          <Term expr={<>ln π<sub>k</sub></>} name={tr("prior", "prior")} value={num(dmath.log(model.priors[1]), 2)} color={CORAL} />
          <span>−</span>
          <Term expr={<>½ ln |Σ<sub>k</sub>|</>} name={tr("taille du nuage", "size of the cloud")} value={withDet ? num(0.5 * logDet(model.covs[1]), 2) : tr("même", "same")} color={MINT} />
          <span>−</span>
          <Term expr={<>½ (x − μ<sub>k</sub>)ᵀ Σ<sub>k</sub>⁻¹ (x − μ<sub>k</sub>)</>} name={tr("distance au carré", "squared distance")} value={num(0.5 * mahalanobis2(probe, model.means[1], model.covs[1]), 2)} color={SKY} />
          <span>=</span>
          <Term expr={<>δ<sub>k</sub>(x)</>} name={tr("score", "score")} value={num(score(probe, model.means[1], model.covs[1], model.priors[1], withDet), 2)} color={AMBER} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`Voici quatre points à classer, avec les ${sizes[0]} + ${sizes[1]} points d’entraînement (priors ${percent(model.priors[0])} et ${percent(model.priors[1])}). Pour chacun : la distance au carré à chaque classe, puis le score ${withDet ? "(prior, taille et distance)" : "(prior et distance : la taille est la même pour les deux)"}. Le plus grand score gagne.`,
          `Here are four points to classify, with the ${sizes[0]} + ${sizes[1]} training points (priors ${percent(model.priors[0])} and ${percent(model.priors[1])}). For each: the squared distance to each class, then the score ${withDet ? "(prior, size and distance)" : "(prior and distance: the size is the same for both)"}. The largest score wins.`)}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">x</th><th scope="col">d²<sub>1</sub></th><th scope="col">d²<sub>2</sub></th><th scope="col">δ<sub>1</sub></th><th scope="col">δ<sub>2</sub></th><th scope="col">{tr("réponse", "answer")}</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>({num(r.p[0], 2)} ; {num(r.p[1], 2)})</td><td>{num(r.d[0], 2)}</td><td>{num(r.d[1], 2)}</td><td>{num(r.s[0], 2)}</td><td>{num(r.s[1], 2)}</td>
                  <td>{r.answer === 1 ? tr("seconde classe", "second class") : tr("première classe", "first class")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
