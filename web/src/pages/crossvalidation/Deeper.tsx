import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { CORAL, TEXT } from "../../components/lab/view";
import type { score } from "../../lib/challenges/foundations";
import type { oneStandardError } from "../../lib/demos/foundations";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

/** What lies beyond the lesson: the score as a formula, the rounds redone by hand, the rule of one standard error. */
export function Deeper({ result, byDegree, choice }: {
  result: ReturnType<typeof score>;
  byDegree: { degree: number; mean: number; se: number }[];
  choice: ReturnType<typeof oneStandardError>;
}): JSX.Element {
  const count = result.folds.length;
  const rows = result.folds.slice(0, count <= 10 ? count : 8);
  const m = result.errors.length;
  const best = byDegree[choice.best - 1];
  return (
    <div className="explain course">
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>CV = (1/K) Σ MSE<sub>k</sub></>} name={`score, K = ${m}`} value={num(result.mean)} color={CORAL} />
          <span>,</span>
          <Term expr={<>SE = sd(MSE<sub>k</sub>) / √K</>} name={tr("erreur type", "standard error")} value={num(result.se)} color={TEXT} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Les erreurs des blocs, puis leur moyenne et son incertitude.", "The errors of the folds, then their average and its uncertainty.")}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">{tr("Bloc", "Fold")}</th><th scope="col">{tr("points appris", "points learned")}</th><th scope="col">{tr("points testés", "points tested")}</th><th scope="col">MSE<sub>k</sub></th></tr></thead>
            <tbody>
              {rows.map((f) => (
                <tr key={f.fold}><th scope="row">{f.fold + 1}</th><td>{f.train.length}</td><td>{f.valid.length}</td><td>{f.error === null ? tr("écarté", "left out") : num(f.error)}</td></tr>
              ))}
              {count > rows.length && <tr><td colSpan={4}>{tr(`… et ${count - rows.length} autres blocs`, `… and ${count - rows.length} more folds`)}</td></tr>}
              <tr><th scope="row">{tr("Score", "Score")}</th><td colSpan={3}>{tr(`somme des ${m} erreurs / ${m} = ${num(result.mean)}`, `sum of the ${m} errors / ${m} = ${num(result.mean)}`)}</td></tr>
              <tr><th scope="row">{tr("Erreur type", "Standard error")}</th><td colSpan={3}>{tr(`écart type des ${m} erreurs / √${m} = ${num(result.se)}`, `standard deviation of the ${m} errors / √${m} = ${num(result.se)}`)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("La règle d’une erreur type", "The one-standard-error rule")}</h2>
        <p>{tr("La courbe de score est bruitée et souvent plate près de son minimum. La règle retient le modèle le plus simple dont le score ne dépasse pas le meilleur de plus d’une erreur type.", "The score curve is noisy and often flat near its minimum. The rule keeps the simplest model whose score is no more than one standard error above the best.")}</p>
        <div className="panel hand">
          <table>
            <tbody>
              <tr><th scope="row">{tr("Seuil de la règle", "Rule threshold")}</th><td>{tr(`meilleur score + son erreur type = ${num(best.mean + (best.se || 0))} → degré ${choice.simplest}`, `best score + its standard error = ${num(best.mean + (best.se || 0))} → degree ${choice.simplest}`)}</td></tr>
            </tbody>
          </table>
        </div>
        <p>{tr("Mélanger les blocs suppose des observations indépendantes. Sur une série temporelle, on garde des blocs contigus ou une fenêtre qui grandit avec le temps. Le jeu de test, lui, reste à part et ne sert qu’à la fin.", "Shuffling the folds assumes independent observations. On a time series, you keep contiguous folds or a window that grows with time. The test set stays apart and is used only at the end.")}</p>
      </section>
    </div>
  );
}
