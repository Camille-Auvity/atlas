import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { CORAL, MINT } from "../../components/lab/view";
import { count, EXTRA, extraRun, type Recipe } from "../../lib/challenges/extra";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { Deeper } from "./Deeper";
import { LEAF_OPTIONS, LEAF_Q, percent, RECIPE_OPTIONS, RECIPE_Q, SIZE_Q, triesOptions, TRIES_Q } from "./settings";
import { ErrorLines, TreePair } from "./views";

const { size: B } = EXTRA;
const closest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));
const at = (recipe: Recipe, tries: number, minLeaf: number, noise = false) => extraRun({ recipe, tries, minLeaf, noise });

/** The lesson of extra-trees: a cut drawn at random, an average that makes up for it, leaves that are too small, columns of chance, against the random forest. */
export function ExtraLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [recipe1, setRecipe1] = useState<Recipe>("forest");
  const [size2, setSize2] = useState(1);
  const [minLeaf3, setMinLeaf3] = useState(1);
  const [tries4, setTries4] = useState(1);
  const [recipe5, setRecipe5] = useState<Recipe>("forest");
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated clients, not written down.
  const search = at("forest", 1, 1);
  const random = at("extra", 1, 1);
  const ratio = search.cuts / random.cuts;
  const right1 = closest(ratio, [2, 9, 100]);
  const averaged = random.history[B - 1];
  const right2 = averaged < random.alone - 0.04 ? 1 : averaged > random.alone - 0.01 ? 0 : 1;
  const short = at("extra", 1, 3);
  const right3 = short.history[B - 1] < averaged - 0.02 ? 2 : short.history[B - 1] > averaged + 0.02 ? 0 : 1;
  const noisy1 = at("extra", 1, 1, true);
  const noisy4 = at("extra", 4, 1, true);
  const right4 = noisy4.history[B - 1] < noisy1.history[B - 1] - 0.02 ? 0 : noisy4.history[B - 1] > noisy1.history[B - 1] + 0.02 ? 2 : 1;
  const searchShort = at("forest", 1, 3);
  const gap = short.history[B - 1] - searchShort.history[B - 1];
  const right5 = gap > 0.03 ? 0 : gap < -0.03 ? 2 : 1;

  const run1 = at(recipe1, 1, 1);
  const run2 = at("extra", 1, 1);
  const run3 = at("extra", 1, minLeaf3);
  const run4 = at("extra", tries4, 1, true);
  const clean4 = at("extra", tries4, 1);
  const run5 = at(recipe5, 1, 3);
  const other5 = at(recipe5 === "extra" ? "forest" : "extra", 1, 3);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("feuilles par arbre", "leaves per tree"), num(run1.leaves, 0), tr(`coupes comparées pour ${B} arbres`, `cuts compared for ${B} trees`), count(run1.cuts));
    if (active === 1) return pair(tr(`erreur de l’arbre n° ${size2}`, `error of tree no. ${size2}`), percent(run2.singles[size2 - 1]), tr(`erreur de la moyenne de ${size2}`, `error of the average of ${size2}`), percent(run2.history[size2 - 1]));
    if (active === 2) return pair(tr("feuilles par arbre", "leaves per tree"), num(run3.leaves, 0), tr(`erreur de la moyenne de ${B}`, `error of the average of ${B}`), percent(run3.history[B - 1]));
    if (active === 3) return pair(tr("erreur avec les colonnes de hasard", "error with the random columns"), percent(run4.history[B - 1]), tr("erreur sans elles", "error without them"), percent(clean4.history[B - 1]));
    return pair(tr("erreur de cette recette", "error of this recipe"), percent(run5.history[B - 1]), tr("coupes comparées", "cuts compared"), count(run5.cuts));
  };
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <TreePair run={run1} size={1} />}
      {active === 1 && <TreePair run={run2} size={size2} />}
      {active === 2 && <TreePair run={run3} size={B} />}
      {active === 3 && <ErrorLines series={[
        { name: "noisy", color: CORAL, run: run4, label: tr("avec deux colonnes de hasard", "with two random columns") },
        { name: "clean", color: MINT, run: clean4, label: tr("sans colonnes de hasard (pointillés)", "without random columns (dashed)"), dashed: true },
      ]} />}
      {active >= 4 && <TreePair run={run5} size={B} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Une coupe tirée au sort", "A cut drawn at random")}
          keep={guessed.cut ? tr("une forêt aléatoire cherche, à chaque nœud, la meilleure des coupes possibles ; les extra-trees en tirent une au hasard, sans chercher, et gardent la meilleure des quelques coupes tirées. Le calcul fond.", "a random forest searches, at each node, for the best of the possible cuts; extra-trees draw one at random, without searching, and keep the best of the few cuts drawn. The work melts away.") : undefined}>
          <p>{tr(`Mêmes ${EXTRA.n} clients que la forêt aléatoire. À chaque nœud, la forêt compare toutes les coupes possibles de la variable tirée. Les extra-trees tirent un seuil au hasard entre le plus petit et le plus grand des clients du nœud, et le gardent : une seule coupe comparée.`,
            `The same ${EXTRA.n} clients as the random forest. At each node, the forest compares all the possible cuts of the drawn feature. Extra-trees draw a threshold at random between the smallest and the largest of the clients of the node, and keep it: a single cut compared.`)}</p>
          <Quiz question={tr(`Pour faire pousser ${B} arbres, la forêt compare ${count(search.cuts)} coupes. Les extra-trees en compareront…`, `To grow ${B} trees, the forest compares ${count(search.cuts)} cuts. Extra-trees will compare…`)}
            options={[tr("environ 2 fois moins", "about 2 times fewer"), tr("environ 9 fois moins", "about 9 times fewer"), tr("environ 100 fois moins", "about 100 times fewer")]} right={right1}
            onAnswer={() => { guess("cut"); setRecipe1("extra"); }}
            why={tr(`${count(random.cuts)}, soit ${num(ratio, 1)} fois moins. Ce n’est pas du temps mesuré : le tri des valeurs, qui est le gros du coût de la recherche, disparaît lui aussi.`, `${count(random.cuts)}, that is ${num(ratio, 1)} times fewer. It is not measured time: the sorting of the values, which is the bulk of the cost of the search, goes away too.`)} />
          <Do>
            <Choice question={RECIPE_Q} value={recipe1} options={RECIPE_OPTIONS} onChange={setRecipe1} />
          </Do>
          <See>{tr(`${recipe1 === "extra" ? "Extra-trees" : "Forêt aléatoire"} : ${num(run1.leaves, 0)} feuilles par arbre, ${count(run1.cuts)} coupes comparées pour ${B} arbres. L’arbre n° 1 est dessiné à gauche.`, `${recipe1 === "extra" ? "Extra-trees" : "Random forest"}: ${num(run1.leaves, 0)} leaves per tree, ${count(run1.cuts)} cuts compared for ${B} trees. Tree no. 1 is drawn on the left.`)}</See>
        </Step>

        <Step title={tr("Une moyenne qui rattrape", "An average that makes up")}
          keep={guessed.average ? tr("un arbre à coupes tirées au hasard est bien moins bon qu’un arbre soigné, mais ses erreurs ne sont pas celles du voisin : la moyenne de beaucoup d’arbres les compense.", "a tree with cuts drawn at random is much worse than a careful tree, but its mistakes are not its neighbour’s: the average of many trees makes up for them.") : undefined}>
          <p>{tr("Une coupe tirée au hasard est souvent mauvaise, et un arbre qui n’en a que de pareilles découpe mal le plan. Chaque arbre se trompe à sa façon : en les moyennant, les erreurs se compensent.", "A cut drawn at random is often bad, and a tree made only of such cuts divides the plane poorly. Each tree is wrong in its own way: averaging them, the mistakes make up for each other.")}</p>
          <Quiz question={tr(`Un arbre seul se trompe en moyenne ${percent(random.alone, 0)} du temps sur des clients neufs. La moyenne de ${B} arbres se trompera…`, `A single tree is wrong on average ${percent(random.alone, 0)} of the time on new clients. The average of ${B} trees will be wrong…`)}
            options={[tr("à peu près autant", "about as often"), tr("nettement moins, mais pas près de zéro", "clearly less, but not near zero"), tr("presque jamais", "almost never")]} right={right2}
            onAnswer={() => { guess("average"); setSize2(B); }}
            why={tr(`${percent(averaged, 0)}. La moyenne ne descend pas près de zéro : les arbres se trompent en partie de la même façon, et l’erreur commune ne se compense pas.`, `${percent(averaged, 0)}. The average does not go near zero: the trees are wrong partly in the same way, and the shared error does not make up.`)} />
          <Do>
            <Slider question={SIZE_Q} value={size2} output={String(size2)} min={1} max={B} step={1} ends={["1", String(B)]} onChange={setSize2} />
          </Do>
          <See>{tr(`Avec ${size2} arbre${size2 > 1 ? "s" : ""} : ${percent(run2.history[size2 - 1])} d’erreur sur des clients neufs. Un arbre seul se trompe ${percent(run2.alone)} en moyenne.`, `With ${size2} tree${size2 > 1 ? "s" : ""}: ${percent(run2.history[size2 - 1])} error on new clients. A single tree is wrong ${percent(run2.alone)} on average.`)}</See>
        </Step>

        <Step title={tr("Des feuilles trop petites", "Leaves that are too small")}
          keep={guessed.leaf ? tr("des coupes au hasard laissent de très petites feuilles et des arbres profonds, qui collent au bruit : fixer un minimum de quelques observations par feuille est le réglage qui compte le plus.", "cuts at random leave very small leaves and deep trees, which stick to the noise: setting a minimum of a few observations per leaf is the setting that matters most.") : undefined}>
          <p>{tr(`Les arbres poussent jusqu’à des feuilles pures, avec une seule observation. Ici, ${num(random.leaves, 0)} feuilles en moyenne pour ${EXTRA.n} clients : presque une par client.`, `The trees grow until the leaves are pure, with a single observation. Here, ${num(random.leaves, 0)} leaves on average for ${EXTRA.n} clients: almost one per client.`)}</p>
          <Quiz question={tr(`Avec des feuilles d’au moins 3 observations, au lieu d’une, l’erreur de la moyenne (${percent(averaged, 0)}) sera…`, `With leaves of at least 3 observations, instead of 1, the error of the average (${percent(averaged, 0)}) will be…`)}
            options={[tr("plus forte", "higher"), tr("à peu près la même", "about the same"), tr("plus faible", "lower")]} right={right3}
            onAnswer={() => { guess("leaf"); setMinLeaf3(3); }}
            why={tr(`${percent(short.history[B - 1], 0)}, avec ${num(short.leaves, 0)} feuilles par arbre. Une feuille de 3 clients au moins ne colle plus à un seul d’entre eux.`, `${percent(short.history[B - 1], 0)}, with ${num(short.leaves, 0)} leaves per tree. A leaf of at least 3 clients no longer sticks to a single one of them.`)} />
          <Do>
            <Choice question={LEAF_Q} value={minLeaf3} options={LEAF_OPTIONS} onChange={setMinLeaf3} />
          </Do>
          <See>{tr(`Feuilles d’au moins ${minLeaf3} : ${num(run3.leaves, 0)} feuilles par arbre, ${percent(run3.history[B - 1])} d’erreur. Trop grandes, elles lissent trop : à 12, l’erreur remonte.`, `Leaves of at least ${minLeaf3}: ${num(run3.leaves, 0)} leaves per tree, ${percent(run3.history[B - 1])} error. Too large, they smooth too much: at 12, the error rises.`)}</See>
        </Step>

        <Step title={tr("Des colonnes de hasard", "Random columns")}
          keep={guessed.noise ? tr("un arbre ne choisit entre des coupes que parmi celles qu’il a tirées : avec une seule variable tirée, il subit une colonne de hasard une fois sur deux. Tirer plus de variables lui laisse écarter les pires coupes.", "a tree chooses only among the cuts it has drawn: with a single feature drawn, it has to take a column of chance one time in two. Drawing more features lets it set aside the worst cuts.") : undefined}>
          <p>{tr("On ajoute deux colonnes de pur hasard aux deux vraies. Avec une seule variable tirée à chaque nœud, une coupe sur deux est tirée sur du hasard, sans autre choix.", "Two columns of pure chance are added to the two real ones. With a single feature drawn at each node, one cut in two is drawn on chance, with no other choice.")}</p>
          <Quiz question={tr(`Avec une variable tirée à chaque nœud, l’erreur est ${percent(noisy1.history[B - 1], 0)}. En tirant les 4 variables à chaque nœud, elle sera…`, `With one feature drawn at each node, the error is ${percent(noisy1.history[B - 1], 0)}. Drawing all 4 features at each node, it will be…`)}
            options={[tr("plus faible", "lower"), tr("à peu près la même", "about the same"), tr("plus forte", "higher")]} right={right4}
            onAnswer={() => { guess("noise"); setTries4(4); }}
            why={tr(`${percent(noisy4.history[B - 1], 0)}. Chaque nœud tire quatre coupes et garde la meilleure : une coupe sur une vraie colonne l’emporte presque toujours sur une coupe sur du hasard.`, `${percent(noisy4.history[B - 1], 0)}. Each node draws four cuts and keeps the best: a cut on a real column almost always beats a cut on chance.`)} />
          <Do>
            <Choice question={TRIES_Q} value={tries4} options={triesOptions(true)} onChange={setTries4} />
          </Do>
          <See>{tr(`${tries4} variable${tries4 > 1 ? "s" : ""} tirée${tries4 > 1 ? "s" : ""} : ${percent(run4.history[B - 1])} d’erreur avec les colonnes de hasard, ${percent(clean4.history[B - 1])} sans elles.${run4.history[B - 1] <= clean4.history[B - 1] + 0.005 ? " Les colonnes de hasard ne gênent plus : l’écart qui reste est celui du hasard de l’échantillon." : ""}`, `${tries4} feature${tries4 > 1 ? "s" : ""} drawn: ${percent(run4.history[B - 1])} error with the random columns, ${percent(clean4.history[B - 1])} without them.${run4.history[B - 1] <= clean4.history[B - 1] + 0.005 ? " The random columns no longer get in the way: the gap that remains is the luck of the sample." : ""}`)}</See>
        </Step>

        <Step title={tr("Contre la forêt aléatoire", "Against the random forest")}
          keep={guessed.versus ? tr("avec une feuille minimale raisonnable, les extra-trees font à peu près aussi bien que la forêt aléatoire pour bien moins de coupes comparées ; leur frontière est un peu plus lisse, parce que chaque coupe est tirée au lieu d’être collée aux clients.", "with a reasonable minimum leaf, extra-trees do about as well as the random forest for far fewer cuts compared; their boundary is a little smoother, because each cut is drawn instead of being stuck to the clients.") : undefined}>
          <p>{tr("Les deux recettes ont maintenant des feuilles d’au moins 3 observations et une variable tirée à chaque nœud. La forêt cherche la meilleure coupe sur des tirages bootstrap ; les extra-trees tirent la coupe, sur tout l’échantillon.", "Both recipes now have leaves of at least 3 observations and one feature drawn at each node. The forest searches for the best cut on bootstrap draws; extra-trees draw the cut, on the whole sample.")}</p>
          <Quiz question={tr("Les extra-trees, comparées à la forêt aléatoire, se trompent…", "Extra-trees, compared with the random forest, are wrong…")}
            options={[tr("bien plus souvent", "much more often"), tr("à peu près autant", "about as often"), tr("bien moins souvent", "much less often")]} right={right5}
            onAnswer={() => { guess("versus"); setRecipe5("extra"); }}
            why={tr(`${percent(short.history[B - 1], 0)} contre ${percent(searchShort.history[B - 1], 0)}, avec ${num(searchShort.cuts / short.cuts, 0)} fois moins de coupes comparées.`, `${percent(short.history[B - 1], 0)} against ${percent(searchShort.history[B - 1], 0)}, with ${num(searchShort.cuts / short.cuts, 0)} times fewer cuts compared.`)} />
          <Do>
            <Choice question={RECIPE_Q} value={recipe5} options={RECIPE_OPTIONS} onChange={setRecipe5} />
          </Do>
          <See>{tr(`${recipe5 === "extra" ? "Extra-trees" : "Forêt aléatoire"} : ${percent(run5.history[B - 1])} d’erreur, ${count(run5.cuts)} coupes comparées. L’autre recette : ${percent(other5.history[B - 1])} et ${count(other5.cuts)}.`, `${recipe5 === "extra" ? "Extra-trees" : "Random forest"}: ${percent(run5.history[B - 1])} error, ${count(run5.cuts)} cuts compared. The other recipe: ${percent(other5.history[B - 1])} and ${count(other5.cuts)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vous voulez une forêt vite apprise sur beaucoup de lignes. Quel changement par rapport à la forêt aléatoire ?", "You want a forest learned quickly on many rows. What change from the random forest?"),
          options: [tr("Tirer les coupes au hasard (extra-trees)", "Draw the cuts at random (extra-trees)"), tr("Chercher une meilleure coupe à chaque nœud", "Search for a better cut at each node")], right: 0,
          why: tr(`Une coupe tirée remplace la comparaison de toutes les autres : ${num(ratio, 0)} fois moins de coupes comparées ici, pour une erreur du même ordre une fois les feuilles réglées.`, `A drawn cut replaces the comparison of all the others: ${num(ratio, 0)} times fewer cuts compared here, for an error of the same order once the leaves are set.`),
        },
        {
          question: tr("Vos extra-trees poussent jusqu’à des feuilles d’une observation. Que faire ?", "Your extra-trees grow to leaves of one observation. What do you do?"),
          options: [tr("Fixer un minimum de quelques observations par feuille", "Set a minimum of a few observations per leaf"), tr("Rien : la moyenne compense", "Nothing: the average makes up for it")], right: 0,
          why: tr(`À une observation, ${percent(averaged, 0)} d’erreur ; à 3, ${percent(short.history[B - 1], 0)}. La moyenne compense les erreurs qui diffèrent d’un arbre à l’autre, pas celle de coller au bruit.`, `At one observation, ${percent(averaged, 0)} error; at 3, ${percent(short.history[B - 1], 0)}. The average makes up for mistakes that differ from tree to tree, not for sticking to the noise.`),
        },
        {
          question: tr("Vos données ont beaucoup de colonnes qui ne disent rien. Quel réglage ?", "Your data has many columns that say nothing. Which setting?"),
          options: [tr("Tirer plus de variables à chaque nœud", "Draw more features at each node"), tr("En tirer le moins possible", "Draw as few as possible")], right: 0,
          why: tr(`Avec les 4 variables tirées, l’erreur passe de ${percent(noisy1.history[B - 1], 0)} à ${percent(noisy4.history[B - 1], 0)} : chaque nœud garde la meilleure de quatre coupes au lieu de subir la seule tirée.`, `With all 4 features drawn, the error goes from ${percent(noisy1.history[B - 1], 0)} to ${percent(noisy4.history[B - 1], 0)}: each node keeps the best of four cuts instead of taking the only one drawn.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Les extra-trees tirent chaque coupe au hasard (un seuil entre le plus petit et le plus grand du nœud) au lieu de chercher la meilleure : beaucoup moins de coupes comparées.", "Extra-trees draw each cut at random (a threshold between the smallest and the largest of the node) instead of searching for the best: far fewer cuts compared.")}</li>
          <li>{tr("Un arbre seul est médiocre et très profond ; la moyenne de beaucoup d’arbres compense les erreurs qui diffèrent d’un arbre à l’autre.", "A single tree is mediocre and very deep; the average of many trees makes up for the mistakes that differ from tree to tree.")}</li>
          <li>{tr("Fixez une feuille minimale (quelques observations) : c’est le réglage qui compte le plus.", "Set a minimum leaf (a few observations): it is the setting that matters most.")}</li>
          <li>{tr("Avec des colonnes inutiles, tirez plus de variables à chaque nœud pour pouvoir écarter les pires coupes.", "With useless columns, draw more features at each node so that the worst cuts can be set aside.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots, la formule en direct, et les tirages refaits à la main", "The idea in words, the formula live, and the draws redone by hand")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}

