import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY } from "../../components/lab/view";
import { isoRun, spotRow } from "../../lib/challenges/isolation";
import { averagePath, pathLength, scoreOfPath } from "../../lib/demos/isolation";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { TREES } from "./settings";

const run = isoRun({ world: "round", trees: TREES, subsample: 256 });
const far = run.rows[spotRow("far")].x;
const farPath = run.forest.trees.reduce((s, t) => s + pathLength(t, far), 0) / TREES;
const SIZES = [2, 4, 8, 16, 64, 256];
const PATHS = [2, 5, averagePath(256), 14];

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper(): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Beaucoup de méthodes de détection décrivent d’abord ce qui est normal (une densité, une distance, une forme), puis repèrent ce qui s’en écarte. La forêt d’isolement (isolation forest, Liu, Ting et Zhou, 2008) fait l’inverse : elle ne décrit rien, elle essaie d’isoler chaque point avec des coupes tirées au hasard, comme on sépare un objet des autres avec des cloisons.",
          "Many detection methods first describe what is normal (a density, a distance, a shape), then spot what departs from it. The isolation forest (Liu, Ting and Zhou, 2008) does the opposite: it describes nothing, it tries to isolate each point with random cuts, like separating an object from the others with partitions.")}</p>
        <p>{tr("Un point loin des autres est séparé en quelques cloisons ; un point au milieu du nuage en demande beaucoup. Le nombre de cloisons, moyenné sur beaucoup d’arbres, est le chemin h(x) : il est court pour une anomalie. Chaque arbre n’est grandi que sur un petit échantillon (256 points par défaut), et s’arrête à la profondeur d’un arbre équilibré de cet échantillon : on ne cherche pas à isoler les points ordinaires jusqu’au bout, seulement à voir qui part vite.",
          "A point far from the others is separated in a few partitions; a point in the middle of the cloud takes many. The number of partitions, averaged over many trees, is the path h(x): it is short for an anomaly. Each tree is grown only on a small sample (256 points by default), and stops at the depth of a balanced tree of that sample: the ordinary points are not isolated to the end, we only watch who leaves quickly.")}</p>
        <p>{tr("Ce que l’on gagne : un calcul léger (les arbres sont petits, et il n’y a pas de distances à calculer), et aucune étiquette. Ce que l’on paie : des coupes parallèles aux axes, qui laissent des bandes de score élevé le long des axes autour d’un nuage en diagonale, et un score qui classe sans dire où mettre le seuil.",
          "What is gained: light computation (the trees are small, and there are no distances to compute), and no labels. What is paid: cuts parallel to the axes, which leave bands of high score along the axes around a diagonal cloud, and a score that ranks without saying where to put the threshold.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p className="muted small-text">{tr(`Le point lointain de l’atelier (x₁ = ${num(far[0], 2)}, x₂ = ${num(far[1], 2)}), avec ${TREES} arbres de 256 points.`, `The far point of the workshop (x₁ = ${num(far[0], 2)}, x₂ = ${num(far[1], 2)}), with ${TREES} trees of 256 points.`)}</p>
        <div className="formula panel">
          <Term expr={<>E[h(x)]</>} name={tr("chemin moyen", "mean path")} value={num(farPath, 2)} color={CORAL} />
          <span>,</span>
          <Term expr={<>c(ψ) = 2(ln(ψ − 1) + {tr("0,5772", "0.5772")}) − 2(ψ − 1)/ψ</>} name={tr("chemin d’un point moyen", "path of an average point")} value={num(averagePath(256), 2)} color={SKY} />
          <span>,</span>
          <Term expr={<>s = 2<sup>−E[h]/c(ψ)</sup></>} name={tr("score", "score")} value={num(scoreOfPath(farPath, 256), 2)} color={AMBER} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr("Le chemin h(x) compte les coupes faites, plus c(n) pour les n points restés ensemble dans la feuille quand l’arbre s’arrête : ce qu’il faudrait encore de coupes pour les séparer. Voici c(n) pour quelques tailles, puis le score de chemins de différentes longueurs avec 256 points par arbre.",
          "The path h(x) counts the cuts made, plus c(n) for the n points left together in the leaf when the tree stops: what it would still take to separate them. Here is c(n) for a few sizes, then the score of paths of different lengths with 256 points per tree.")}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">n</th>{SIZES.map((n) => <th key={n} scope="col">{n}</th>)}</tr></thead>
            <tbody><tr><th scope="row">c(n)</th>{SIZES.map((n) => <td key={n}>{num(averagePath(n), 2)}</td>)}</tr></tbody>
          </table>
        </div>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">{tr("chemin h", "path h")}</th>{PATHS.map((h) => <th key={h} scope="col">{num(h, 2)}</th>)}</tr></thead>
            <tbody><tr><th scope="row">{tr("score 2^(−h / c(256))", "score 2^(−h / c(256))")}</th>{PATHS.map((h) => <td key={h}>{num(scoreOfPath(h, 256), 2)}</td>)}</tr></tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
