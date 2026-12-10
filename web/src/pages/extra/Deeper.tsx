import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY } from "../../components/lab/view";
import { dataOf, EXTRA } from "../../lib/challenges/extra";
import { bestCut, cutAt, gini } from "../../lib/demos/cart";
import { createRng } from "../../lib/rng";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { percent } from "./settings";

const { rows } = dataOf(false);
const NAMES = ["x₁", "x₂"];
/** Five draws of the cut of the root: a feature, then a threshold between its smallest and its largest value. */
const draws = Array.from({ length: 5 }, (_, k) => {
  const rng = createRng(k + 1);
  const feature = Math.floor(rng() * 2);
  const values = rows.map((r) => r.x[feature]);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const threshold = low + rng() * (high - low);
  return { feature, low, high, threshold, cut: cutAt(rows, feature, threshold) };
});
const best = [0, 1].map((feature) => ({ feature, cut: bestCut(rows, feature) })).reduce((a, b) => (a.cut!.score <= b.cut!.score ? a : b));
const root = gini(rows.reduce((s, r) => s + r.y, 0), rows.length);

/** What lies beyond the lesson: the idea in plain words, the formula live, and the draws redone by hand. */
export function Deeper(): JSX.Element {
  const first = draws[0];
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un arbre classique, à chaque nœud, essaie toutes les coupes possibles des variables qu’il a le droit de regarder et garde celle qui sépare le mieux les classes. Les extra-trees (extremely randomized trees, Geurts, Ernst et Wehenkel, 2006) font deux choses de plus au hasard : la variable, comme une forêt aléatoire, et aussi le seuil, tiré uniformément entre le plus petit et le plus grand des clients du nœud.",
          "A classic tree, at each node, tries all the possible cuts of the features it may look at and keeps the one that best separates the classes. Extra-trees (extremely randomized trees, Geurts, Ernst and Wehenkel, 2006) leave two more things to chance: the feature, like a random forest, and also the threshold, drawn uniformly between the smallest and the largest of the clients of the node.")}</p>
        <p>{tr("Quand plusieurs variables sont tirées, on garde la meilleure des coupes tirées : le hasard propose, l’impureté dispose. Il n’y a en général pas de tirage bootstrap : chaque arbre voit tout l’échantillon, et c’est le hasard des coupes qui rend les arbres différents.",
          "When several features are drawn, the best of the cuts drawn is kept: chance proposes, impurity disposes. There is usually no bootstrap draw: each tree sees the whole sample, and it is the chance of the cuts that makes the trees different.")}</p>
        <p>{tr("Ce que l’on gagne : des coupes à comparer bien moins nombreuses, donc un calcul bien moindre, et une frontière un peu plus lisse. Ce que l’on paie : des arbres plus profonds, plus de biais par arbre, et une sensibilité aux colonnes inutiles quand on tire peu de variables. Le comparatif de ce calcul est un nombre de coupes, pas un temps mesuré : sur une machine, le tri des valeurs, qui disparaît, compte beaucoup.",
          "What is gained: far fewer cuts to compare, hence much less work, and a slightly smoother boundary. What is paid: deeper trees, more bias per tree, and a sensitivity to useless columns when few features are drawn. The comparison here is a number of cuts, not a measured time: on a machine, the sorting of the values, which goes away, counts for a lot.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p className="muted small-text">{tr(`Le premier tirage de la racine : la variable ${NAMES[first.feature]}, entre ${num(first.low, 2)} et ${num(first.high, 2)}.`, `The first draw of the root: the feature ${NAMES[first.feature]}, between ${num(first.low, 2)} and ${num(first.high, 2)}.`)}</p>
        <div className="formula panel">
          <Term expr={<>θ ~ U(min, max)</>} name={tr("seuil tiré", "drawn threshold")} value={num(first.threshold, 2)} color={CORAL} />
          <span>,</span>
          <Term expr={<>G(θ) = (n<sub>g</sub> G<sub>g</sub> + n<sub>d</sub> G<sub>d</sub>) / n</>} name={tr("impureté de la coupe", "impurity of the cut")} value={num(first.cut.score, 3)} color={SKY} />
          <span>,</span>
          <Term expr={<>G<sub>0</sub> = 2p(1 − p)</>} name={tr("impureté de la racine", "impurity of the root")} value={num(root, 3)} color={AMBER} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire les tirages à la main", "Redo the draws by hand")}</h2>
        <p>{tr(`Voici cinq tirages de la coupe de la racine, sur les ${EXTRA.n} clients (impureté de départ ${num(root, 3)}), puis la meilleure coupe qu’une recherche trouverait. Un tirage peut être très bon ou presque inutile : un seul ne dit rien, c’est la moyenne de beaucoup d’arbres qui compte. Chaque coupe laisse à gauche les clients dont la variable est au plus égale au seuil.`,
          `Here are five draws of the cut of the root, on the ${EXTRA.n} clients (starting impurity ${num(root, 3)}), then the best cut a search would find. A draw can be very good or nearly useless: one alone says nothing, it is the average of many trees that counts. Each cut leaves on the left the clients whose feature is at most the threshold.`)}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">{tr("tirage", "draw")}</th><th scope="col">{tr("variable", "feature")}</th><th scope="col">θ</th><th scope="col">n<sub>g</sub> / n<sub>d</sub></th><th scope="col">G(θ)</th><th scope="col">{tr("gain", "gain")}</th></tr></thead>
            <tbody>
              {draws.map((d, i) => (
                <tr key={i}>
                  <td>{i + 1}</td><td>{NAMES[d.feature]}</td><td>{num(d.threshold, 2)}</td><td>{d.cut.left.n} / {d.cut.right.n}</td><td>{num(d.cut.score, 3)}</td><td>{percent((root - d.cut.score) / root, 0)}</td>
                </tr>
              ))}
              <tr><th scope="row">{tr("meilleure coupe", "best cut")}</th><td>{NAMES[best.feature]}</td><td>{num(best.cut!.threshold, 2)}</td><td>–</td><td>{num(best.cut!.score, 3)}</td><td>{percent((root - best.cut!.score) / root, 0)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
