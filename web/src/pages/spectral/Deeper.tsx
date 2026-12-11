import { useState, type JSX } from "react";
import { Choice } from "../../components/lab/Controls";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { eigen, laplacian, normalisedCut } from "../../lib/demos/spectral";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

// Four points: 1 and 2 are close, 3 and 4 are close, and a link of weight `bridge` joins 2 and 3.
const BRIDGES: [number, string][] = [0.05, 0.2, 0.5, 1].map((v) => [v, num(v, 2)]);
const weights = (bridge: number): number[][] => [[0, 1, 0, 0], [1, 0, bridge, 0], [0, bridge, 0, 1], [0, 0, 1, 0]];

/** What lies beyond the lesson: the idea in plain words, the quantities live on four points, and the calculation by hand. */
export function Deeper(): JSX.Element {
  const [bridge, setBridge] = useState(0.2);
  const w = weights(bridge);
  const { values, vectors } = eigen(laplacian(w));
  const cut = normalisedCut(w, [0, 0, 1, 1]);
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("k-means suppose que chaque groupe est une boule autour d’un centre : il range un point dans le groupe dont le centre est le plus proche. Un croissant, un anneau n’ont pas de centre qui les représente. Mais on reconnaît ces groupes à autre chose : on passe d’un point à un autre, de proche en proche, sans jamais quitter le groupe.",
          "k-means supposes that each group is a ball around a centre: it puts a point in the group whose centre is nearest. A crescent or a ring has no centre that stands for it. But these groups are recognised by something else: you move from one point to another, step by step, without ever leaving the group.")}</p>
        <p>{tr("Le clustering spectral met cette idée en calcul. On relie chaque point à ses plus proches voisins : cela donne un graphe. Un bon groupe est un morceau de ce graphe, fortement relié en dedans et à peine relié au dehors. Chercher la meilleure coupe est difficile, mais les vecteurs propres de la matrice du graphe (son Laplacien) en donnent une approximation : leurs coordonnées placent les points de sorte que ceux d’un même morceau se retrouvent ensemble, en tas droits.",
          "Spectral clustering turns this idea into a computation. Each point is linked to its nearest neighbours: this gives a graph. A good group is a piece of this graph, strongly linked inside and barely linked outside. Finding the best cut is hard, but the eigenvectors of the graph's matrix (its Laplacian) give an approximation: their coordinates place the points so that those of the same piece end up together, in straight lumps.")}</p>
        <p>{tr("Il reste alors un problème de boules : k-means, sur ces coordonnées, y réussit. On a changé l’espace, pas la méthode de regroupement.", "What remains is a problem of balls: k-means, on these coordinates, succeeds. The space has changed, not the grouping method.")}</p>
      </section>
      <section>
        <h2>{tr("Les grandeurs, en direct", "The quantities, live")}</h2>
        <p className="muted small-text">{tr("Quatre points : 1 et 2 sont proches, 3 et 4 le sont aussi, et un lien joint 2 et 3. Réglez son poids.", "Four points: 1 and 2 are close, 3 and 4 are close too, and a link joins 2 and 3. Set its weight.")}</p>
        <Choice question={tr("Quel poids pour le lien entre 2 et 3 ?", "What weight for the link between 2 and 3?")} value={bridge} options={BRIDGES} onChange={setBridge} />
        <div className="formula panel">
          <Term expr={<>λ₂</>} name={tr("deuxième valeur propre", "second eigenvalue")} value={num(values[1], 3)} color={CORAL} />
          <span>,</span>
          <Term expr={<>λ₃</>} name={tr("troisième valeur propre", "third eigenvalue")} value={num(values[2], 3)} color={SKY} />
          <span>,</span>
          <Term expr={<>Ncut</>} name={tr("coupe normalisée de {1, 2} | {3, 4}", "normalised cut of {1, 2} | {3, 4}")} value={num(cut, 3)} color={AMBER} />
          <span>,</span>
          <Term expr={<>2w / (2 + w)</>} name={tr("la même, à la main", "the same, by hand")} value={num((2 * bridge) / (2 + bridge), 3)} color={MINT} />
        </div>
        <p className="muted small-text">{tr(`Plus le lien est faible, plus λ₂ est proche de zéro : le graphe est presque en deux morceaux, et la coupe normalisée, le poids coupé rapporté à celui de chaque morceau, vaut 2w / (2 + w).`, `The weaker the link, the closer λ₂ is to zero: the graph is almost in two pieces, and the normalised cut, the weight cut relative to that of each piece, is 2w / (2 + w).`)}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr("Le deuxième vecteur propre donne à chaque point un nombre : son signe dit de quel côté de la coupe le point se trouve.", "The second eigenvector gives each point a number: its sign says on which side of the cut the point lies.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le clustering spectral sur quatre points", "Spectral clustering on four points")}>
            <thead><tr><th scope="col" />{[1, 2, 3, 4].map((i) => <th key={i} scope="col">{tr("point", "point")} {i}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">{tr("degré", "degree")}</th>{w.map((row, i) => <td key={i}>{num(row.reduce((a, b) => a + b, 0), 2)}</td>)}</tr>
              <tr><th scope="row">{tr("deuxième vecteur propre", "second eigenvector")}</th>{vectors[1].map((v, i) => <td key={i}>{num(v, 3)}</td>)}</tr>
              <tr><th scope="row">{tr("côté de la coupe", "side of the cut")}</th>{vectors[1].map((v, i) => <td key={i}>{v < 0 ? "−" : "+"}</td>)}</tr>
            </tbody>
          </table>
        </div>
        <p className="muted small-text">{tr("Les deux premiers points ont le même signe, les deux derniers l’autre : la coupe passe par le lien faible.", "The first two points have the same sign, the last two the other: the cut goes through the weak link.")}</p>
      </section>
    </div>
  );
}
