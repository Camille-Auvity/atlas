import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice } from "../../components/lab/Controls";
import { data, elbow, FIRST_RANK, fit, FULL, pcaRun, percent, RANKS, SEEDS, TRUE_PARTS } from "../../lib/challenges/nmf";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { partsReading, rankReading, versusReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { IMAGE_OPTIONS, IMAGES_Q, RANK_OPTIONS, RANK_Q, ROUNDS_Q, ROUND_OPTIONS, SEED_OPTIONS, SEED_Q } from "./settings";
import { ImagesStage, PartsStage, RankStage, VersusStage } from "./views";

const nearest = (value: number, targets: number[]) => targets.indexOf(targets.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a)));
const N = TRUE_PARTS;

/** The lesson of NMF: images made of parts, updates that only multiply, PCA beside it, how many components, and the start. */
export function NmfLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [shown1, setShown1] = useState(4);
  const [rounds2, setRounds2] = useState(2);
  const [r3, setR3] = useState(2);
  const [r4, setR4] = useState(2);
  const [seed5, setSeed5] = useState(1);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated images, not written down.
  const final = fit(FIRST_RANK, FULL);
  const pca4 = pcaRun(FIRST_RANK);
  const eight = fit(8, FULL);
  const edge = elbow();
  const wide = fit(RANKS[RANKS.length - 1], FULL);
  const starts = SEEDS.filter((s) => fit(FIRST_RANK, FULL, s).readable >= 0.9).length;
  const here1 = data().slice(0, shown1);
  const top1 = Math.max(...here1.flat());
  const here2 = fit(FIRST_RANK, rounds2);
  const here3 = fit(r3, FULL);
  const pca3 = pcaRun(r3);
  const here4 = fit(r4, FULL);
  const before4 = r4 > 1 ? fit(r4 - 1, FULL).error : null;
  const here5 = fit(FIRST_RANK, FULL, seed5);

  const right1 = [2, 4, 8].indexOf(edge);
  const right2 = fit(FIRST_RANK, 20).readable >= 0.9 ? 1 : 0;
  const right3 = pca4.error < final.error - 1e-4 ? 1 : final.error < pca4.error - 1e-4 ? 0 : 2;
  const right4 = final.error - eight.error < 0.01 ? 1 : 0;
  const right5 = nearest(starts / SEEDS.length, [1 / SEEDS.length, 0.5, 1]);

  const pair = (a: string, av: string, b: string, bv: string) => <div className="lesson-readout"><span>{a} <b>{av}</b></span><span>{b} <b>{bv}</b></span></div>;
  const readout = (active: number) => {
    if (active === 0) return pair(tr("images montrées", "images shown"), String(shown1), tr("pixels par image", "pixels per image"), "36");
    if (active === 1) return pair(tr("mises à jour", "updates"), String(rounds2), tr("erreur de reconstruction", "reconstruction error"), num(here2.error, 3));
    if (active === 2) return pair(tr("composantes", "components"), String(r3), tr("composantes lisibles : NMF, PCA", "readable components: NMF, PCA"), `${percent(here3.readable)}, 0 %`);
    if (active === 3) return pair(tr("composantes", "components"), String(r4), tr("erreur de reconstruction", "reconstruction error"), num(here4.error, 3));
    return pair(tr("départ au hasard", "random start"), String(seed5), tr("erreur de reconstruction", "reconstruction error"), num(here5.error, 4));
  };
  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <ImagesStage shown={shown1} />}
      {active === 1 && <PartsStage r={FIRST_RANK} rounds={rounds2} bare />}
      {active === 2 && <VersusStage r={r3} />}
      {active === 3 && <RankStage r={r4} />}
      {active >= 4 && <PartsStage r={FIRST_RANK} rounds={FULL} seed={seed5} bare />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Des images faites de parties", "Images made of parts")}
          keep={guessed.parts ? tr("chaque image est une somme de quelques parties (ici des barres), chacune présente ou non, avec sa force. Rien ne s’y retranche : une partie ne fait qu’ajouter de l’encre.", "each image is a sum of a few parts (here bars), each present or not, with its own strength. Nothing is subtracted: a part only adds ink.") : undefined}>
          <p>{tr(`Voici des images de 6 × 6 pixels. Chacune est faite de quelques barres, deux horizontales et deux verticales, présentes ou non et plus ou moins fortes ; là où deux barres se croisent, leurs forces s’ajoutent. On cherche à retrouver les barres sans qu’on les ait dites.`, `Here are images of 6 × 6 pixels. Each is made of a few bars, two horizontal and two vertical, present or not and more or less strong; where two bars cross, their strengths add up. The aim is to find the bars without being told them.`)}</p>
          <Quiz question={tr("À partir de combien de composantes l’erreur de reconstruction cesse-t-elle de baisser nettement ?", "From how many components does the reconstruction error stop falling markedly?")}
            options={["2", "4", "8"]} right={right1}
            onAnswer={() => { guess("parts"); setShown1(8); }}
            why={tr(`${edge} : l’erreur passe de ${num(fit(edge - 1, FULL).error, 2)} à ${num(fit(edge, FULL).error, 2)} en y arrivant, puis ne baisse plus que de ${num(fit(edge, FULL).error - wide.error, 3)} jusqu’à ${RANKS[RANKS.length - 1]}. C’est le nombre de barres.`, `${edge}: the error goes from ${num(fit(edge - 1, FULL).error, 2)} to ${num(fit(edge, FULL).error, 2)} on reaching it, then goes down by only ${num(fit(edge, FULL).error - wide.error, 3)} up to ${RANKS[RANKS.length - 1]}. This is the number of bars.`)} />
          <Do>
            <Choice question={IMAGES_Q} value={shown1} options={IMAGE_OPTIONS} onChange={setShown1} />
          </Do>
          <See>{tr(`Sur ces ${shown1} images, la valeur d’un pixel va de 0 à ${num(top1, 2)}, jamais en dessous : il n’y a que des quantités à ajouter.`, `On these ${shown1} images, the value of a pixel goes from 0 to ${num(top1, 2)}, never below: there are only quantities to add.`)}</See>
        </Step>

        <Step title={tr("Des mises à jour qui ne font que multiplier", "Updates that only multiply")}
          keep={guessed.updates ? tr("NMF part de taches au hasard, positives, et à chaque tour les multiplie par un rapport positif, qui rapproche leur produit de la table. Rien ne devient négatif, et l’erreur ne remonte jamais.", "NMF starts from random, positive blotches and at each round multiplies them by a positive ratio that brings their product closer to the table. Nothing becomes negative, and the error never rises.") : undefined}>
          <p>{tr("Quatre composantes, donc quatre taches au départ. Faites avancer le calcul : à chaque mise à jour, chaque tache est multipliée, pixel par pixel, par un rapport positif.", "Four components, so four blotches at the start. Move the computation on: at each update, each blotch is multiplied, pixel by pixel, by a positive ratio.")}</p>
          <Quiz question={tr("Après 20 mises à jour, les quatre composantes sont…", "After 20 updates, the four components are…")}
            options={[tr("encore des taches", "still blotches"), tr("déjà des barres lisibles", "already readable bars"), tr("celles de PCA", "those of PCA")]} right={right2}
            onAnswer={() => { guess("updates"); setRounds2(20); }}
            why={tr(`${percent(fit(FIRST_RANK, 20).readable)} sont des barres lisibles et l’erreur est tombée à ${num(fit(FIRST_RANK, 20).error, 2)}. Après 2 mises à jour, ${percent(fit(FIRST_RANK, 2).readable)} et ${num(fit(FIRST_RANK, 2).error, 2)}.`, `${percent(fit(FIRST_RANK, 20).readable)} are readable bars and the error has fallen to ${num(fit(FIRST_RANK, 20).error, 2)}. After 2 updates, ${percent(fit(FIRST_RANK, 2).readable)} and ${num(fit(FIRST_RANK, 2).error, 2)}.`)} />
          <Do>
            <Choice question={ROUNDS_Q} value={rounds2} options={ROUND_OPTIONS} onChange={setRounds2} />
          </Do>
          <See>{partsReading({ r: FIRST_RANK, parts: N, readable: here2.readable, recovered: here2.recovered, rounds: rounds2 })}</See>
        </Step>

        <Step title={tr("NMF contre PCA", "NMF against PCA")}
          keep={guessed.versus ? tr("à nombre de composantes égal, PCA reconstruit au moins aussi bien : c’est ce qu’elle optimise. Mais ses composantes, de tous signes, s’ajoutent et se retranchent : on ne les lit pas comme des parties.", "for an equal number of components, PCA rebuilds at least as well: this is what it optimises. But its components, of both signs, add and subtract: they cannot be read as parts.") : undefined}>
          <p>{tr("Mêmes images, même nombre de composantes. En haut, les parties de NMF ; en dessous, les composantes de PCA, en bleu là où le poids est positif, en corail là où il est négatif.", "Same images, same number of components. On top, the parts of NMF; below, the components of PCA, in blue where the weight is positive, in coral where it is negative.")}</p>
          <Quiz question={tr("À 4 composantes, laquelle reconstruit le mieux les images ?", "With 4 components, which rebuilds the images best?")}
            options={["NMF", "PCA", tr("à égalité", "a tie")]} right={right3}
            onAnswer={() => { guess("versus"); setR3(FIRST_RANK); }}
            why={tr(`PCA : ${num(pca4.error, 3)} d’erreur contre ${num(final.error, 3)}. Elle est faite pour cela. Mais ${percent(pca4.negative)} du poids de ses composantes est négatif, et aucune n’est une barre.`, `PCA: an error of ${num(pca4.error, 3)} against ${num(final.error, 3)}. It is made for this. But ${percent(pca4.negative)} of the weight of its components is negative, and none is a bar.`)} />
          <Do>
            <Choice question={RANK_Q} value={r3} options={RANK_OPTIONS} onChange={setR3} />
          </Do>
          <See>{guessed.versus
            ? versusReading({ nmfError: here3.error, pcaError: pca3.error, negative: pca3.negative, nmfReadable: here3.readable, pcaReadable: 0 })
            : tr(`Avec ${r3} composantes, ${percent(here3.readable)} de celles de NMF se lisent comme une barre ; ${percent(pca3.negative)} du poids de celles de PCA est négatif.`, `With ${r3} components, ${percent(here3.readable)} of those of NMF read as a bar; ${percent(pca3.negative)} of the weight of those of PCA is negative.`)}</See>
        </Step>

        <Step title={tr("Combien de parties", "How many parts")}
          keep={guessed.rank ? tr("l’erreur chute jusqu’au nombre de parties, puis ne baisse presque plus : ce coude est le nombre à garder. Au-delà, des composantes se partagent les mêmes parties, et la lecture se brouille.", "the error falls down to the number of parts, then hardly goes down any more: this elbow is the number to keep. Beyond it, components share the same parts, and the reading gets blurred.") : undefined}>
          <p>{tr("Le nombre de composantes, comme celui de groupes pour k-means, se choisit. La courbe donne l’erreur de NMF (trait plein) et de PCA (pointillés) pour chaque nombre ; le trait vertical marque celui que vous regardez.", "The number of components, like that of groups for k-means, is for you to choose. The curve gives the error of NMF (solid) and of PCA (dashes) for each number; the vertical line marks the one you are looking at.")}</p>
          <Quiz question={tr("Avec 8 composantes au lieu de 4, l’erreur de NMF…", "With 8 components instead of 4, the error of NMF…")}
            options={[tr("chute encore beaucoup", "still falls a lot"), tr("ne baisse presque plus", "hardly goes down any more"), tr("remonte", "rises")]} right={right4}
            onAnswer={() => { guess("rank"); setR4(8); }}
            why={tr(`Elle ne baisse que de ${num(final.error - eight.error, 3)} (${num(final.error, 3)} puis ${num(eight.error, 3)}), et ${percent(eight.readable)} des composantes seulement sont lisibles : les autres copient ou découpent une barre.`, `It goes down by only ${num(final.error - eight.error, 3)} (${num(final.error, 3)} then ${num(eight.error, 3)}), and only ${percent(eight.readable)} of the components are readable: the others copy or cut up a bar.`)} />
          <Do>
            <Choice question={RANK_Q} value={r4} options={RANK_OPTIONS} onChange={setR4} />
          </Do>
          <See>{rankReading({ r: r4, error: here4.error, before: before4, last: wide.error, readable: here4.readable })}</See>
        </Step>

        <Step title={tr("Un autre départ", "Another start")}
          keep={guessed.start ? tr("le départ au hasard change l’ordre des parties, pas ce qu’elles sont, quand les parties sont bien séparées. Quand elles se recouvrent beaucoup, les départs divergent : on relance plusieurs fois et l’on garde l’erreur la plus basse.", "the random start changes the order of the parts, not what they are, when the parts are well separated. When they overlap a lot, the starts diverge: run it several times and keep the lowest error.") : undefined}>
          <p>{tr("NMF ne trouve pas toujours la même solution : son départ est tiré au hasard, et le calcul ne s’arrête qu’au premier creux de l’erreur qu’il rencontre.", "NMF does not always find the same solution: its start is drawn at random, and the computation stops only at the first hollow of the error it meets.")}</p>
          <Quiz question={tr(`Avec ${SEEDS.length} départs au hasard différents, combien retrouvent les quatre barres ?`, `With ${SEEDS.length} different random starts, how many find the four bars?`)}
            options={[tr("un seul", "only one"), tr("la moitié", "half of them"), tr("tous", "all of them")]} right={right5}
            onAnswer={() => { guess("start"); setSeed5(2); }}
            why={tr(`${starts} sur ${SEEDS.length}, à ${num(Math.min(...SEEDS.map((s) => fit(FIRST_RANK, FULL, s).error)), 4)}–${num(Math.max(...SEEDS.map((s) => fit(FIRST_RANK, FULL, s).error)), 4)} d’erreur : ces barres sont bien séparées. Avec des parties qui se recouvrent, ce ne serait pas si net.`, `${starts} out of ${SEEDS.length}, at ${num(Math.min(...SEEDS.map((s) => fit(FIRST_RANK, FULL, s).error)), 4)}–${num(Math.max(...SEEDS.map((s) => fit(FIRST_RANK, FULL, s).error)), 4)} of error: these bars are well separated. With parts that overlap, it would not be so clear.`)} />
          <Do>
            <Choice question={SEED_Q} value={seed5} options={SEED_OPTIONS} onChange={setSeed5} />
          </Do>
          <See>{partsReading({ r: FIRST_RANK, parts: N, readable: here5.readable, recovered: here5.recovered, rounds: FULL })} {tr(`Erreur : ${num(here5.error, 4)}.`, `Error: ${num(here5.error, 4)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Vous voulez des composantes que l’on puisse nommer, sur des images. Que choisir ?", "You want components that can be named, on images. What to choose?"),
          options: [tr("NMF : ses composantes sont des parties positives", "NMF: its components are positive parts"), tr("PCA : elle reconstruit un peu mieux", "PCA: it rebuilds a little better")], right: 0,
          why: tr(`${percent(final.readable)} des composantes de NMF sont une barre, contre 0 % pour PCA, qui ne reconstruit mieux que de ${num(final.error - pca4.error, 3)}.`, `${percent(final.readable)} of the components of NMF are a bar, against 0% for PCA, which rebuilds better by only ${num(final.error - pca4.error, 3)}.`),
        },
        {
          question: tr("Votre table contient des rendements, positifs et négatifs. NMF convient-elle ?", "Your table contains returns, positive and negative. Is NMF suitable?"),
          options: [tr("Non : elle suppose des valeurs positives, il faut PCA ou l’analyse de facteurs", "No: it supposes positive values, PCA or factor analysis is needed"), tr("Oui : il suffit d’ajouter un peu pour les rendre positifs", "Yes: just add a little to make them positive")], right: 0,
          why: tr("Décaler les valeurs change ce que les parties représentent : un rendement nul ne vaut plus zéro. NMF est faite pour des quantités qui s’additionnent, des images, des comptages, des fréquences.", "Shifting the values changes what the parts stand for: a null return is no longer zero. NMF is made for quantities that add up: images, counts, frequencies."),
        },
        {
          question: tr("À 8 composantes l’erreur est à peine plus basse qu’à 4. Que garder ?", "At 8 components the error is barely lower than at 4. What to keep?"),
          options: [tr("4 : le coude de la courbe", "4: the elbow of the curve"), tr("8 : l’erreur est la plus basse", "8: the error is the lowest")], right: 0,
          why: tr(`${num(final.error, 3)} contre ${num(eight.error, 3)} : un gain de ${num(final.error - eight.error, 3)}, au prix de ${percent(1 - eight.readable)} de composantes illisibles.`, `${num(final.error, 3)} against ${num(eight.error, 3)}: a gain of ${num(final.error - eight.error, 3)}, at the price of ${percent(1 - eight.readable)} of unreadable components.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("NMF écrit une table positive comme une somme de parties positives : V ≈ WH. Rien ne se retranche, donc les parties se lisent.", "NMF writes a positive table as a sum of positive parts: V ≈ WH. Nothing is subtracted, so the parts can be read.")}</li>
          <li>{tr("Les mises à jour multiplient les composantes par un rapport positif : tout reste positif et l’erreur ne remonte jamais. On s’arrête quand elle ne baisse plus.", "The updates multiply the components by a positive ratio: everything stays positive and the error never rises. Stop when it no longer goes down.")}</li>
          <li>{tr("PCA reconstruit un peu mieux à nombre égal, mais ses composantes de tous signes se compensent : elles ne se lisent pas comme des parties.", "PCA rebuilds a little better for an equal number, but its components of both signs cancel each other out: they cannot be read as parts.")}</li>
          <li>{tr("Le nombre de composantes se lit au coude de la courbe d’erreur ; le départ au hasard peut changer la solution, on relance et l’on garde l’erreur la plus basse.", "The number of components is read at the elbow of the error curve; the random start can change the solution, run it again and keep the lowest error.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’analyse de facteurs, comparée à PCA : l’idée, les grandeurs en direct et le calcul à la main", "Factor analysis, compared with PCA: the idea, the quantities live and the calculation by hand")}</summary>
          <Deeper />
        </details>
      </div>
    </>
  );
}
