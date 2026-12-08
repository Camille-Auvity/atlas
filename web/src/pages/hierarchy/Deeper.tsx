import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { LINKAGE_NAMES } from "../../lib/challenges/hierarchy";
import { LINKAGES } from "../../lib/demos/hierarchy";
import { tr } from "../../lib/i18n";
import { APART, HAND, HAND_NAMES, HAND_TREES, secondMerges, written } from "./settings";

/** What lies beyond the lesson: the idea in plain words, the four linkages live, the hand calculation and the pitfalls. */
export function Deeper(): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("C’est un arbre de famille des observations. Les plus ressemblantes se réunissent les premières, puis les familles se réunissent entre elles, jusqu’à n’en faire qu’une.", "It is a family tree of the observations. The most alike are joined first, then the families join one another, until only one is left.")}</p>
        <p>{tr("Contrairement à k-means, rien n’est tiré au hasard et on ne donne pas le nombre de groupes au départ.", "Unlike k-means, nothing is drawn at random and you do not give the number of groups at the start.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr(<>La distance entre les groupes G = {"{A, B}"} et H = {"{C, D}"} des quatre valeurs ci-dessous, selon le lien.</>, <>The distance between the groups G = {"{A, B}"} and H = {"{C, D}"} of the four values below, by linkage.</>)}</p>
        <div className="formula panel">
          <Term expr={<>min d(i, j)</>} name={tr("lien simple : la paire la plus proche", "single linkage: the closest pair")} value={written(APART.single)} color={SKY} />
          <span>,</span>
          <Term expr={<>max d(i, j)</>} name={tr("lien complet : la paire la plus éloignée", "complete linkage: the farthest pair")} value={written(APART.complete)} color={AMBER} />
          <span>,</span>
          <Term expr={<>{tr("moyenne", "mean")} d(i, j)</>} name={tr("lien moyen : toutes les paires", "average linkage: all the pairs")} value={written(APART.average)} color={MINT} />
          <span>,</span>
          <Term expr={<>√(2 n<sub>G</sub> n<sub>H</sub> / (n<sub>G</sub> + n<sub>H</sub>)) ‖μ<sub>G</sub> − μ<sub>H</sub>‖</>} name={tr("Ward : l’écart des centres, pesé par les effectifs", "Ward: the gap between the centers, weighted by the sizes")} value={written(APART.ward)} color={CORAL} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Quatre valeurs", "Four values")}{tr(" : ", ": ")}{HAND_NAMES.map((name, i) => `${name} = ${written(HAND[i])}`).join(", ")}. {tr("Voici la distance de chacune des trois fusions.", "Here is the distance of each of the three merges.")}</p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
            <thead><tr><th scope="col">{tr("lien", "linkage")}</th><th scope="col">{tr("1re", "1st")}</th><th scope="col">{tr("2e", "2nd")}</th><th scope="col">{tr("3e", "3rd")}</th></tr></thead>
            <tbody>
              {LINKAGES.map((l) => <tr key={l}><th scope="row">{LINKAGE_NAMES[l]}</th>{HAND_TREES[l].map((m, i) => <td key={i}>{written(m.height)}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
        <p>{tr("La première fusion réunit toujours A et B. La deuxième sépare les liens : elle donne ", "The first merge always joins A and B. The second tells the linkages apart: it gives ")}{secondMerges()}.</p>
      </section>
      <section>
        <h2>{tr("Les pièges", "Pitfalls")}</h2>
        <p>{tr("Une fusion n’est jamais défaite : une mauvaise réunion au début reste dans tout l’arbre. Et comme pour k-means, standardisez les variables, sinon l’unité la plus grande décide seule des distances.", "A merge is never undone: a bad merge early on stays in the whole tree. And as with k-means, standardize the features, otherwise the largest unit alone decides the distances.")}</p>
        <p>{tr("Le calcul compare toutes les paires : confortable pour quelques milliers d’observations, trop lourd pour des millions.", "The computation compares all pairs: comfortable for a few thousand observations, too heavy for millions.")}</p>
      </section>
    </div>
  );
}
