import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, MINT, SKY } from "../../components/lab/view";
import type { Scale } from "../../lib/demos/umap";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { BACK, HAND, HAND_LINK, HAND_SCALE, HAND_WEIGHTS, percent, tenth } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the formulas, the hand calculation and the pitfalls. */
export function Deeper({ scale, links, curve, duel }: { scale: Scale; links: number; curve: { a: number; b: number }; duel: number }): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Dessiner un réseau d’amitiés : on note d’abord qui est proche de qui, puis on déplace les noms sur la feuille jusqu’à ce que les amis soient côte à côte.", "Think of drawing a network of friendships: first you note who is close to whom, then you move the names around on the sheet until friends sit side by side.")}</p>
        <p>{tr("Chaque point mesure les distances à sa façon : son plus proche voisin compte toujours pour 1, et les suivants de moins en moins. Les zones serrées et les zones vides sont ainsi traitées de la même manière.", "Each point measures distances in its own way: its nearest neighbor always counts for 1, and the next ones less and less. Crowded areas and empty areas are thus treated the same way.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>w<sub>j|i</sub> = exp(−max(0, d<sub>ij</sub> − ρ<sub>i</sub>) / σ<sub>i</sub>)</>} name={tr("le poids donné à un voisin", "the weight given to a neighbor")} value={`σ = ${num(scale.sigma, 3)}`} color={MINT} />
          <span>,</span>
          <Term expr={<>w<sub>ij</sub> = w<sub>j|i</sub> + w<sub>i|j</sub> − w<sub>j|i</sub> w<sub>i|j</sub></>} name={tr("le lien entre deux points", "the link between two points")} value={tr(`${links} liens`, `${links} links`)} color={AMBER} />
          <span>,</span>
          <Term expr={<>v<sub>ij</sub> = 1 / (1 + a ‖y<sub>i</sub> − y<sub>j</sub>‖<sup>2b</sup>)</>} name={tr("la force lue sur la carte", "the strength read on the map")} value={`a = ${num(curve.a, 2)} ; b = ${num(curve.b, 2)}`} color={SKY} />
        </div>
        <p>{tr("La carte est réglée pour que v ressemble à w. Chaque lien tire ses deux extrémités, d’autant plus souvent qu’il est fort ; à chaque fois, quelques points pris au hasard sont repoussés. La distance minimale ne change que a et b.", "The map is tuned so that v resembles w. Each link pulls its two ends together, more often the stronger it is; each time, a few randomly picked points are pushed away. The minimum distance only changes a and b.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(<>Un point a trois voisins, aux distances 1, 2 et 3, et se compte lui-même : quatre en tout. Le plus proche fixe ρ = 1. La largeur σ est choisie pour que les trois poids fassent en tout log₂ 4 = 2 : ici σ = {num(HAND_SCALE.sigma, 2)}.</>, <>A point has three neighbors, at distances 1, 2 and 3, and counts itself: four in all. The nearest fixes ρ = 1. The width σ is chosen so that the three weights add up to log₂ 4 = 2: here σ = {num(HAND_SCALE.sigma, 2)}.</>)}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
            <thead><tr><th scope="col">{tr("voisin", "neighbor")}</th><th scope="col">distance</th><th scope="col">{tr("au-delà de ρ", "beyond ρ")}</th><th scope="col">{tr("poids", "weight")}</th></tr></thead>
            <tbody>
              {HAND.map((d, i) => <tr key={d}><th scope="row">{"ABC"[i]}</th><td>{d}</td><td>{d - HAND_SCALE.rho}</td><td>{tenth(HAND_WEIGHTS[i])}</td></tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr(<>Si B, de son côté, ne donne à ce point qu’un poids de {percent(BACK)}, le lien entre eux vaut {tenth(HAND_LINK)} : il suffit qu’un des deux tienne à l’autre pour que le lien compte.</>, <>If B, for its part, gives this point a weight of only {percent(BACK)}, the link between them is worth {tenth(HAND_LINK)}: it is enough for either one to care about the other for the link to count.</>)}</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr(<>On lit souvent qu’UMAP garde mieux que t-SNE la disposition d’ensemble. Sur les données de cette fiche, ce n’est pas acquis : avec {duel} voisins, la chaîne perd son ordre, et t-SNE garde davantage de voisins sur les trois jeux. Tant que le voisinage reste étroit, cet ordre change aussi beaucoup d’un tirage à l’autre.</>, <>You often read that UMAP preserves the overall layout better than t-SNE. On the data of this entry, that is not a given: with {duel} neighbors, the chain loses its order, and t-SNE keeps more neighbors on all three datasets. As long as the neighborhood stays narrow, that order also changes a lot from one draw to the next.</>)}</p>
        <p>{tr("La carte dépend du nombre de voisins, du point de départ et du tirage. Essayez plusieurs réglages avant de croire un dessin.", "The map depends on the number of neighbors, the starting point and the draw. Try several settings before believing a drawing.")}</p>
      </section>
    </div>
  );
}
