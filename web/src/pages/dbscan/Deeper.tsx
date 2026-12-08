import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, TEXT } from "../../components/lab/view";
import { neighbours, type Kind } from "../../lib/demos/dbscan";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { HAND, HAND_KIND, HAND_POINTS, HAND_RUN, KIND_NAMES, LINE_VALUES, written } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formula live, the hand calculation and the pitfalls. */
export function Deeper({ near, eps, minPts, kind }: { near: number; eps: number; minPts: number; kind: Kind }): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Une foule sur une place : là où les gens se touchent presque, c’est un groupe, quelle que soit sa forme. Un passant à l’écart n’appartient à aucun.", "A crowd in a square: where people almost touch, that is a group, whatever its shape. A passer-by standing apart belongs to none.")}</p>
        <p>{tr("k-means découpe l’espace autour de centres et range tout le monde ; DBSCAN suit les zones denses et accepte de laisser des points de côté.", "k-means cuts the space around centers and files everyone; DBSCAN follows the dense areas and is happy to leave points aside.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>N<sub>ε</sub>(p) = {"{"} q : d(p, q) ≤ ε {"}"}</>} name={tr("les voisins du point regardé, lui compris", "the neighbors of the point looked at, itself included")} value={tr(`${near} points`, `${near} ${near === 1 ? "point" : "points"}`)} color={MINT} />
          <span>,</span>
          <Term expr={<>ε</>} name={tr("le rayon", "the radius")} value={num(eps, 3)} color={AMBER} />
          <span>,</span>
          <Term expr={<>{tr("au cœur si", "at the core if")} |N<sub>ε</sub>(p)| ≥ minPts</>} name={tr(`minPts = ${minPts} : le point est ${KIND_NAMES[kind]}`, `minPts = ${minPts}: the point is ${KIND_NAMES[kind]}`)} value={`${near} ${near >= minPts ? "≥" : "<"} ${minPts}`} color={TEXT} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(`Huit valeurs sur une seule mesure, un rayon ε = ${written(HAND.eps)} et minPts = ${HAND.minPts}. On compte les voisins de chaque valeur, elle comprise.`, `Eight values on a single measure, a radius ε = ${written(HAND.eps)} and minPts = ${HAND.minPts}. We count the neighbors of each value, itself included.`)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
            <thead><tr><th scope="col">{tr("valeur", "value")}</th><th scope="col">{tr("voisins", "neighbors")}</th><th scope="col">{tr("nature", "kind")}</th><th scope="col">{tr("groupe", "group")}</th></tr></thead>
            <tbody>
              {LINE_VALUES.map((v, i) => (
                <tr key={v}><th scope="row">{written(v)}</th><td>{neighbours(HAND_POINTS, i, HAND.eps).length}</td><td>{HAND_KIND[HAND_RUN.kinds[i]]}</td>
                  <td>{HAND_RUN.labels[i] < 0 ? "—" : HAND_RUN.labels[i] + 1}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>{tr("Les pièges", "The pitfalls")}</h2>
        <p>{tr("Les distances décident de tout : standardisez les variables, et méfiez-vous des données à très nombreuses colonnes, où tous les points finissent à peu près aussi loin les uns des autres.", "Distances decide everything: standardize the features, and beware of data with a very large number of columns, where all the points end up about equally far from one another.")}</p>
        <p>{tr("Un point au bord, à portée de deux groupes, va au premier qui l’atteint : il peut changer de camp si l’on change l’ordre des données.", "A border point within reach of two groups goes to the first one that reaches it: it can switch sides if you change the order of the data.")}</p>
      </section>
    </div>
  );
}
