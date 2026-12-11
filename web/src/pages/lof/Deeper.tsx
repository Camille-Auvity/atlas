import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { lofRun, spotRow } from "../../lib/challenges/lof";
import { lof, neighboursOf } from "../../lib/demos/lof";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";

const run = lofRun({ world: "densities", k: 10, method: "lof" });
const at = spotRow("local");
const mean = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
const near = run.nb.order[at].slice(0, 10);
const reachMean = mean(near.map((b) => Math.max(run.model.kdist[b], run.nb.dist[at][b])));

// Five points on a line: four evenly spread, and one far away.
const LINE = [0, 1, 2, 3, 10];
const small = lof(neighboursOf(LINE.map((v) => [v])), 2);

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper(): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Le facteur local d’anomalie (local outlier factor, Breunig, Kriegel, Ng et Sander, 2000) part d’une remarque : un point n’est pas étrange en soi, il l’est par rapport à son voisinage. Un client à 40 mètres de ses voisins est banal à la campagne et très étrange dans un immeuble.",
          "The local outlier factor (Breunig, Kriegel, Ng and Sander, 2000) starts from a remark: a point is not strange in itself, it is strange compared with its neighbourhood. A client 40 metres from their neighbours is ordinary in the countryside and very strange in a block of flats.")}</p>
        <p>{tr("Pour chaque point, on cherche ses k plus proches voisins, et on mesure la densité du point : l’inverse de la distance moyenne qui l’en sépare (une « distance d’atteinte », qui ne descend jamais sous la distance au k-ième voisin du voisin, pour lisser). Le facteur est la densité moyenne des voisins divisée par celle du point.",
          "For each point, we look for its k nearest neighbours, and measure the density of the point: the inverse of the mean distance that separates it from them (a “reachability distance”, which never goes below the neighbour’s own distance to its k-th neighbour, to smooth things out). The factor is the mean density of the neighbours divided by that of the point.")}</p>
        <p>{tr("Ce que l’on gagne : des anomalies repérées dans des données de densités différentes, sans modèle ni étiquette. Ce que l’on paie : un calcul de toutes les distances (peu adapté à de très gros tableaux), un score qui dépend de k, et des distances qui perdent leur sens dans beaucoup de colonnes, ou si les colonnes n’ont pas la même échelle.",
          "What is gained: anomalies spotted in data of different densities, without a model or labels. What is paid: a computation of all the distances (little suited to very large tables), a score that depends on k, and distances that lose their meaning in many columns, or if the columns are not on the same scale.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p className="muted small-text">{tr(`L’anomalie placée près du nuage serré (x₁ = ${num(run.points[at][0], 2)}, x₂ = ${num(run.points[at][1], 2)}), avec k = 10.`, `The anomaly placed near the tight cloud (x₁ = ${num(run.points[at][0], 2)}, x₂ = ${num(run.points[at][1], 2)}), with k = 10.`)}</p>
        <div className="formula panel">
          <Term expr={<>reach(a, b) = max(d<sub>k</sub>(b), d(a, b))</>} name={tr("distance d’atteinte moyenne", "mean reachability distance")} value={num(reachMean, 3)} color={CORAL} />
          <span>,</span>
          <Term expr={<>lrd(a) = 1 / mean<sub>b</sub> reach(a, b)</>} name={tr("densité locale", "local density")} value={num(run.model.density[at], 1)} color={SKY} />
          <span>,</span>
          <Term expr={<>LOF(a) = mean<sub>b</sub> lrd(b) / lrd(a)</>} name={tr("facteur local", "local factor")} value={num(run.model.factor[at], 2)} color={AMBER} />
        </div>
        <p className="muted small-text">{tr(`Les voisins b sont les 10 plus proches de a ; leur densité moyenne est ${num(mean(near.map((b) => run.model.density[b])), 1)}.`, `The neighbours b are the 10 closest to a; their mean density is ${num(mean(near.map((b) => run.model.density[b])), 1)}.`)}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`Cinq points sur une droite, aux positions 0, 1, 2, 3 et 10, et k = 2. Le point 0 a pour voisins 1 et 2 : ses distances d’atteinte sont max(d₂(1), 1) = 1 et max(d₂(2), 2) = 2, donc 1,5 en moyenne et une densité de 2 / 3 ≈ 0,67. Voici le tableau complet : le point à 10 a une densité de ${num(small.density[4], 2)}, bien plus basse que celle de ses voisins, d’où un facteur de ${num(small.factor[4], 1)}.`,
          `Five points on a line, at positions 0, 1, 2, 3 and 10, and k = 2. Point 0 has neighbours 1 and 2: its reachability distances are max(d₂(1), 1) = 1 and max(d₂(2), 2) = 2, so 1.5 on average and a density of 2 / 3 ≈ 0.67. Here is the full table: the point at 10 has a density of ${num(small.density[4], 2)}, far lower than that of its neighbours, hence a factor of ${num(small.factor[4], 1)}.`)}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">{tr("position", "position")}</th>{LINE.map((v) => <th key={v} scope="col">{v}</th>)}</tr></thead>
            <tbody>
              <tr><th scope="row">d₂</th>{small.kdist.map((v, i) => <td key={i}>{num(v, 0)}</td>)}</tr>
              <tr><th scope="row">{tr("densité", "density")}</th>{small.density.map((v, i) => <td key={i}>{num(v, 2)}</td>)}</tr>
              <tr><th scope="row" style={{ color: MINT }}>LOF</th>{small.factor.map((v, i) => <td key={i}>{num(v, 2)}</td>)}</tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
