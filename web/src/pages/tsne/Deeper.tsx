import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, SKY } from "../../components/lab/view";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { HAND, HAND_BELL, HAND_MAP, HAND_PERPLEXITY, tenth } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formulas, the hand calculation and the pitfalls. */
export function Deeper({ sigma, bell }: { sigma: number; bell: number }): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Placer des invités sur un plan de table : impossible de respecter toutes les distances, alors on veille à ce que chacun soit assis près de ses proches.", "Seating guests at a dinner table: it is impossible to respect every distance, so you make sure each one sits near their friends.")}</p>
        <p>{tr("La PCA projette les observations sur les directions les plus étalées. t-SNE déplace des points sur une feuille jusqu’à ce que les voisinages y ressemblent à ceux du départ.", "PCA projects the observations onto the most spread-out directions. t-SNE moves points around on a sheet until the neighborhoods there look like those at the start.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>p<sub>j|i</sub> ∝ exp(−‖x<sub>i</sub> − x<sub>j</sub>‖² / 2σ<sub>i</sub>²)</>} name={tr("le poids donné à un voisin au départ", "the weight given to a neighbor at the start")} value={`σ = ${num(sigma, 3)}`} color={MINT} />
          <span>,</span>
          <Term expr={<>q<sub>ij</sub> ∝ (1 + ‖y<sub>i</sub> − y<sub>j</sub>‖²)<sup>−1</sup></>} name={tr("le poids lu sur la carte", "the weight read on the map")} value={tr("courbe de Student", "Student curve")} color={AMBER} />
          <span>,</span>
          <Term expr={<>KL = Σ p<sub>ij</sub> log(p<sub>ij</sub> / q<sub>ij</sub>)</>} name={tr("l’écart que la carte réduit", "the gap the map reduces")} value={tr(`perplexité ${bell}`, `perplexity ${bell}`)} color={SKY} />
        </div>
        <p className="muted small-text">{tr("La largeur σ et la perplexité sont celles du point regardé dans la première étape de la leçon.", "The width σ and the perplexity are those of the point looked at in the lesson’s first step.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Un point a trois voisins, aux distances 1, 2 et 3. Avec une cloche de largeur σ = 1, chacun reçoit exp(−d² / 2), puis les poids sont ramenés à un total de 100 %. Sur la carte, la même opération part de 1 / (1 + d²).", "A point has three neighbors, at distances 1, 2 and 3. With a bell of width σ = 1, each gets exp(−d² / 2), then the weights are scaled to a total of 100%. On the map, the same operation starts from 1 / (1 + d²).")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
            <thead><tr><th scope="col">{tr("voisin", "neighbor")}</th><th scope="col">distance</th><th scope="col">{tr("poids au départ", "weight at the start")}</th><th scope="col">{tr("poids sur la carte", "weight on the map")}</th></tr></thead>
            <tbody>
              {HAND.map((d, i) => <tr key={d}><th scope="row">{"ABC"[i]}</th><td>{d}</td><td>{tenth(HAND_BELL[i])}</td><td>{tenth(HAND_MAP[i])}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr(`Ces poids de départ ont une perplexité de ${num(HAND_PERPLEXITY, 2)} : à peine deux voisins comptent. La courbe de la carte tombe moins vite : un voisin lointain doit y être placé bien plus loin pour peser aussi peu.`, `These starting weights have a perplexity of ${num(HAND_PERPLEXITY, 2)}: barely two neighbors count. The curve of the map falls off more slowly: a distant neighbor has to be placed much farther away there to weigh as little.`)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Un groupe serré et un groupe étalé peuvent occuper la même place sur la carte, puisque chaque cloche s’adapte à son entourage. L’espace vide entre deux groupes ne dit pas à quel point ils diffèrent.", "A tight group and a spread-out group can take up the same room on the map, since each bell adapts to its surroundings. The empty space between two groups does not say how different they are.")}</p>
        <p>{tr("t-SNE ne fournit pas de formule : pour placer une nouvelle observation, il faut recalculer la carte. Essayez plusieurs perplexités et plusieurs tirages avant de croire un dessin.", "t-SNE provides no formula: to place a new observation, you have to recompute the map. Try several perplexities and several draws before trusting a picture.")}</p>
      </section>
    </div>
  );
}
