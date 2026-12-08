import { useMemo, type JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL } from "../../components/lab/view";
import { BORROWERS } from "../../lib/challenges/knn";
import { nearest } from "../../lib/demos/knn";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { percent } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, the five nearest neighbours by hand, and the pitfalls. */
export function Deeper({ client, k }: { client: [number, number]; k: number }): JSX.Element {
  const close = useMemo(() => nearest(BORROWERS.train, client, k), [client, k]);
  const defaults = close.filter((n) => BORROWERS.train[n.index].y === 1).length;
  const five = useMemo(() => nearest(BORROWERS.train, client, 5), [client]);
  const fiveDefaults = five.filter((n) => BORROWERS.train[n.index].y === 1).length;

  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un client demande un prêt. On cherche, parmi les anciens clients, les dix qui lui ressemblent le plus, et on regarde combien n’ont pas remboursé : c’est l’estimation de son risque.",
          "A client asks for a loan. Among the past clients, you look for the ten most like them, and see how many did not repay: that is the estimate of their risk.")}</p>
        <p>{tr("Aucune droite, aucune courbe n’est supposée. La seule hypothèse : des clients proches se comportent de façon proche.",
          "No line, no curve is assumed. The only assumption: clients who are close behave in close ways.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>p̂(x) = (1/k) Σ yᵢ</>} name={tr("la part de défauts parmi les k voisins", "the share of defaults among the k neighbors")} value={`${defaults} / ${k}`} color={CORAL} />
          <span>,</span>
          <Term expr={<>d = √((x₁ − x₁ᵢ)² + (x₂ − x₂ᵢ)²)</>} name={tr("la distance au voisin le plus éloigné", "the distance to the farthest neighbor")} value={num(close[close.length - 1].distance, 3)} color={AMBER} />
        </div>
        <p>{tr("La somme porte sur les k anciens clients les plus proches de x, où yᵢ vaut 1 si le client a fait défaut. Pour prédire un nombre plutôt qu’une classe, on fait la moyenne de leurs valeurs.",
          "The sum runs over the k past clients closest to x, where yᵢ is 1 if the client defaulted. To predict a number rather than a class, you average their values.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`Le nouveau client est en (${num(client[0], 2)} ; ${num(client[1], 2)}). Les cinq anciens clients les plus proches :`,
          `The new client is at (${num(client[0], 2)}, ${num(client[1], 2)}). The five closest past clients:`)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Les cinq plus proches voisins à la main", "The five nearest neighbors by hand")}>
            <thead><tr><th scope="col">{tr("distance", "distance")}</th><th scope="col">{tr("défaut ?", "default?")}</th></tr></thead>
            <tbody>
              {five.map((n) => <tr key={n.index}><td>{num(n.distance, 3)}</td><td>{BORROWERS.train[n.index].y === 1 ? tr("oui", "yes") : tr("non", "no")}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr(`Il y a ${fiveDefaults} défaut${fiveDefaults > 1 ? "s" : ""} sur 5 : avec k = 5, la probabilité estimée est ${percent(fiveDefaults / 5, 0)}, et le client est classé « ${fiveDefaults > 2 ? "défaut" : "sans défaut"} ».`,
          `There ${fiveDefaults === 1 ? "is" : "are"} ${fiveDefaults} default${fiveDefaults === 1 ? "" : "s"} out of 5: with k = 5, the estimated probability is ${percent(fiveDefaults / 5, 0)}, and the client is classified “${fiveDefaults > 2 ? "default" : "no default"}”.`)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Un revenu en euros et un taux d’endettement entre 0 et 1 ne pèsent pas pareil dans une distance : sans standardisation, le revenu décide seul. Et il n’y a pas d’entraînement, mais il faut garder tous les anciens cas et les parcourir à chaque nouvelle question.",
          "An income in euros and a debt ratio between 0 and 1 do not weigh the same in a distance: without standardization, income decides alone. And there is no training, but you have to keep all the past cases and scan them at every new question.")}</p>
        <p>{tr("Sur des données dans le temps, un test tiré au hasard trompe. L’exemple du cours prédit le niveau du S&P 500 à partir de l’indice des prix et du taux à 10 ans : R² = 0,993 avec un test au hasard, −1,27 avec un test chronologique (2009–2023). La dernière étape de la leçon refait cette expérience sur un historique simulé.",
          "On data over time, a randomly drawn test misleads. The course example predicts the level of the S&P 500 from the price index and the 10-year rate: R² = 0.993 with a random test, −1.27 with a chronological test (2009–2023). The last step of the lesson redoes this experiment on a simulated history.")}</p>
      </section>
    </div>
  );
}
