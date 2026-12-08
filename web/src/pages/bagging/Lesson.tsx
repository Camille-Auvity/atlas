import { useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import {
  bagged, type Base, blockSpread, BLOCKS, distinct, drawTimes, error, fit, FULL, MONTHS, resample, SETS, spread, TRAIN, trueSpread, unseen,
} from "../../lib/demos/bagging";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { averageReading, biasVarianceReading, resampleReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import {
  BLOCK_Q, DRAWS, DRAWS_Q, EACH, four, LESSON_OPTIONS, MODEL_Q, OPENING, percent, SIZE_Q, SIZES, three, WHICH_Q,
} from "./settings";
import { Averaged, Bootstrap, CountSlider, Draw, MonthsView, Variation } from "./views";

const MANY = 25;

/** The lesson of bagging: drawing with replacement, the spread of the draws, the average, bias against variance, months that follow one another. */
export function BaggingLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [size, setSize] = useState(OPENING.size);
  const [draws, setDraws] = useState(OPENING.draws);
  const [which, setWhich] = useState(OPENING.which);
  const [count, setCount] = useState(1);
  const [base, setBase] = useState<Base>(FULL);
  const [block, setBlock] = useState(1);
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated data, not written down.
  const found = resample(size, draws);
  const looked = Math.min(which, draws);
  const times = drawTimes(size, looked - 1);
  const left = times.filter((k) => k === 0).length / size;
  const missing = unseen(OPENING.size);
  const rightMissing = missing < 0.2 ? 0 : missing < 0.5 ? 1 : 2;

  const opening = resample(OPENING.size, OPENING.draws);
  const ratio = opening.spread / opening.formula;
  const rightSpread = ratio > 1.1 ? 0 : ratio < 0.9 ? 2 : 1;

  const single = error(fit(TRAIN, FULL));
  const averaged = error(bagged(FULL, MANY).value);
  const rightAverage = averaged < 0.85 * single ? 2 : averaged > 1.15 * single ? 0 : 1;
  const shown = bagged(FULL, count);
  const shownError = error(shown.value);

  const stump = spread(1, 1);
  const stumps = spread(1, EACH);
  const rightBias = stumps.bias2 < 0.5 * stump.bias2 ? 0 : stumps.bias2 > 1.5 * stump.bias2 ? 2 : 1;
  const one = spread(base, 1);
  const bag = spread(base, EACH);
  const baseName = LESSON_OPTIONS.find(([b]) => b === base)![1];

  const trueDeviation = trueSpread();
  const monthly = blockSpread(1);
  const monthRatio = monthly / trueDeviation;
  const rightMonths = monthRatio < 0.8 ? 0 : monthRatio > 1.2 ? 2 : 1;
  const blocked = blockSpread(block);

  const line = error(fit(TRAIN, "line"));
  const lines = error(bagged("line", 100).value);
  const copies = bagged(FULL, 100, { replace: false, share: 1 });
  const identical = distinct(copies.models) === 1;
  const copiesError = error(copies.value);
  const rightLine = lines < 0.95 * line ? 0 : 1;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("tirage", "draw")} <b>n° {looked}</b></span>
          <span>{tr("clients jamais tirés", "clients never drawn")} <b>{percent(left)}</b></span>
          <span>(1 − 1/n)ⁿ <b>{percent(unseen(size))}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("écart-type des tirages", "standard deviation of the draws")} <b>{four(found.spread)}</b></span>
          <span>{tr("par la formule", "by the formula")} <b>{four(found.formula)}</b></span>
          <span>{tr("tirages", "draws")} <b>{draws}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("modèles moyennés", "models averaged")} <b>{count}</b></span>
          <span>{tr("erreur de la moyenne", "error of the average")} <b>{three(shownError)}</b></span>
          <span>{tr("le même, appris une fois", "the same, trained once")} <b>{three(single)}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("variance", "variance")} <b>{four(one.variance)} → {four(bag.variance)}</b></span>
          <span>{tr("biais²", "squared bias")} <b>{four(one.bias2)} → {four(bag.bias2)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("mois par bloc", "months per block")} <b>{block}</b></span>
        <span>{tr("écart-type annoncé", "standard deviation reported")} <b>{three(blocked)}</b></span>
        <span>{tr("le vrai", "the true one")} <b>{three(trueDeviation)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active <= 1 && (
        <>
          {active === 0 && <Draw sample={found.sample} times={times} size={size} looked={looked} />}
          <Bootstrap found={found} draws={draws} />
        </>
      )}
      {active === 2 && <Averaged count={count} base={FULL} />}
      {active === 3 && <Variation base={base} />}
      {active >= 4 && <MonthsView block={block} />}
    </>
  );

  const sizeSlider = <Slider question={SIZE_Q} value={SIZES.indexOf(size)} output={String(size)} min={0} max={SIZES.length - 1} ends={["20", "2000"]} onChange={(i) => setSize(SIZES[i])} />;
  const drawsSlider = <Slider question={DRAWS_Q} value={DRAWS.indexOf(draws)} output={String(draws)} min={0} max={DRAWS.length - 1} ends={["10", "1000"]} onChange={(i) => { setDraws(DRAWS[i]); setWhich((w) => Math.min(w, DRAWS[i])); }} />;

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Tirer avec remise : certains reviennent, d’autres manquent", "Drawing with replacement: some come back, others are missing")}
          keep={guessed.missing ? tr("un tirage avec remise de n clients parmi n en laisse de côté environ 37 %, quelle que soit la taille de l’échantillon.", "a draw with replacement of n clients out of n leaves out about 37% of them, whatever the size of the sample.") : undefined}>
          <p>{tr("Vous n’avez qu’un échantillon, mais vous aimeriez en avoir plusieurs. Le bootstrap en fabrique : il tire n clients parmi vos n clients, avec remise. Un même client peut revenir plusieurs fois ; d’autres ne sont pas tirés du tout.",
            "You have only one sample, but you would like several. The bootstrap makes them: it draws n clients out of your n clients, with replacement. The same client can come back several times; others are not drawn at all.")}</p>
          <Quiz question={tr(`Un tirage de ${OPENING.size} clients parmi ${OPENING.size}, avec remise. Quelle part des clients n’y entre jamais ?`, `A draw of ${OPENING.size} clients out of ${OPENING.size}, with replacement. What share of the clients never enters it?`)}
            options={[tr("environ 10 %", "about 10%"), tr("environ 37 %", "about 37%"), tr("environ 63 %", "about 63%")]}
            right={rightMissing}
            onAnswer={() => guess("missing")}
            why={tr(`${percent(missing)} : (1 − 1/n)ⁿ, et cette formule tend vers 1/e ≈ 0,368 quand n grandit. Elle ne dépend presque plus de n.`,
              `${percent(missing)}: (1 − 1/n)ⁿ, and this formula tends to 1/e ≈ 0.368 as n grows. It barely depends on n any more.`)} />
          <Do>
            {sizeSlider}
            <Slider question={WHICH_Q} value={looked} output={tr(`n° ${looked}`, `#${looked}`)} min={1} max={draws} ends={[tr("le premier", "the first"), tr("le dernier", "the last")]} onChange={setWhich} />
          </Do>
          <See>{tr(`Avec ${size} clients, le tirage n° ${looked} en laisse ${percent(left)} de côté ; la formule (1 − 1/n)ⁿ donne ${percent(unseen(size))}.`,
            `With ${size} clients, draw #${looked} leaves out ${percent(left)}; the formula (1 − 1/n)ⁿ gives ${percent(unseen(size))}.`)}</See>
        </Step>

        <Step title={tr("L’écart entre les tirages mesure l’incertitude", "The spread between the draws measures the uncertainty")}
          keep={guessed.spread ? tr("l’écart-type d’une statistique sur les tirages remplace une formule : ici, il retrouve celle de la part de défauts.", "the standard deviation of a statistic over the draws replaces a formula: here, it recovers the one for a share of defaults.") : undefined}>
          <p>{tr(`Sur chaque tirage, on recalcule la même statistique, ici la part de défauts. Les ${OPENING.draws} valeurs se dispersent autour de celle de l’échantillon : leur écart-type dit de combien cette part changerait avec un autre échantillon. Pour une part, une formule existe : √(p(1 − p)/n).`,
            `On each draw, we compute the same statistic again, here the share of defaults. The ${OPENING.draws} values scatter around that of the sample: their standard deviation says by how much this share would change with another sample. For a share, a formula exists: √(p(1 − p)/n).`)}</p>
          <Quiz question={tr(`Avec ${OPENING.size} clients et ${OPENING.draws} tirages, l’écart-type des tirages sera, par rapport à celui de la formule…`, `With ${OPENING.size} clients and ${OPENING.draws} draws, the standard deviation of the draws will be, compared with the formula’s…`)}
            options={[tr("bien plus grand", "much larger"), tr("voisin", "close"), tr("bien plus petit", "much smaller")]}
            right={rightSpread}
            onAnswer={() => { guess("spread"); setDraws(1000); }}
            why={tr(`${four(opening.spread)} contre ${four(opening.formula)} : ${Math.round(ratio * 100)} % de celui de la formule, sans l’avoir utilisée. Le bootstrap sert surtout quand aucune formule n’existe.`,
              `${four(opening.spread)} against ${four(opening.formula)}: ${Math.round(ratio * 100)}% of the formula’s, without having used it. The bootstrap is mostly useful when no formula exists.`)} />
          <Do>{sizeSlider}{drawsSlider}</Do>
          <See>{tr(`${draws} tirages de ${size} clients. ${resampleReading({ spread: found.spread, formula: found.formula, draws })}`,
            `${draws} draws of ${size} clients. ${resampleReading({ spread: found.spread, formula: found.formula, draws })}`)}</See>
        </Step>

        <Step title={tr("Moyenner des modèles appris sur chaque tirage", "Averaging models trained on each draw")}
          keep={guessed.average ? tr("le bagging apprend un modèle sur chaque tirage, puis fait la moyenne : un arbre profond, qui varie beaucoup, devient plus stable.", "bagging trains a model on each draw, then averages: a deep tree, which varies a lot, becomes steadier.") : undefined}>
          <p>{tr("Même idée, pour la prédiction. On apprend un modèle sur chaque tirage de l’échantillon, puis on fait la moyenne de leurs réponses. Ici, le modèle est un arbre profond, qui passe par chaque point : il colle au bruit et change à chaque échantillon.",
            "Same idea, for prediction. A model is trained on each draw of the sample, then their answers are averaged. Here, the model is a deep tree, which goes through every point: it clings to the noise and changes with every sample.")}</p>
          <Quiz question={tr(`Appris une fois sur les ${TRAIN.length} points, l’arbre profond se trompe de ${three(single)} (carré moyen) sur des points neufs. En moyennant ${MANY} arbres, chacun appris sur son tirage, l’erreur sera…`,
            `Trained once on the ${TRAIN.length} points, the deep tree is off by ${three(single)} (mean square) on new points. Averaging ${MANY} trees, each trained on its own draw, the error will be…`)}
            options={[tr("plus haute", "higher"), tr("à peu près la même", "about the same"), tr("plus basse", "lower")]}
            right={rightAverage}
            onAnswer={() => { guess("average"); setCount(MANY); }}
            why={tr(`${three(averaged)} contre ${three(single)}. Chaque arbre se trompe à sa façon : en les moyennant, les erreurs qui ne sont que du hasard se compensent.`,
              `${three(averaged)} against ${three(single)}. Each tree is wrong in its own way: averaging them, the errors that are only chance offset one another.`)} />
          <Do><CountSlider value={count} onChange={setCount} /></Do>
          <See>{tr(`${count} modèle${count > 1 ? "s" : ""} : erreur ${three(shownError)}. ${averageReading({ count, average: shownError, single })}`,
            `${count} model${count > 1 ? "s" : ""}: error ${three(shownError)}. ${averageReading({ count, average: shownError, single })}`)}</See>
        </Step>

        <Step title={tr("La moyenne enlève de la variance, pas du biais", "Averaging removes variance, not bias")}
          keep={guessed.bias ? tr("la moyenne enlève de la variance, jamais le biais : partez d’un modèle peu biaisé qui varie beaucoup, comme un arbre assez profond.", "averaging removes variance, never bias: start from a model with little bias that varies a lot, like a fairly deep tree.") : undefined}>
          <p>{tr(`La courbe est simulée : on peut donc recommencer avec ${SETS} échantillons neufs. En haut, un modèle appris sur chacun ; en bas, la moyenne de ${EACH} modèles sur chacun. La variance est l’écart des courbes entre elles ; le biais², l’écart de leur moyenne à la vraie courbe.`,
            `The curve is simulated, so you can start over with ${SETS} fresh samples. On top, one model trained on each; below, the average of ${EACH} models on each. Variance is how far the curves stray from one another; squared bias, how far their average is from the true curve.`)}</p>
          <Quiz question={tr(`Avec des arbres à une seule coupe, le biais² d’un modèle vaut ${four(stump.bias2)}. En moyennant ${EACH} de ces arbres, le biais² sera…`,
            `With one-split trees, the squared bias of one model is ${four(stump.bias2)}. Averaging ${EACH} of these trees, the squared bias will be…`)}
            options={[tr("bien plus bas", "much lower"), tr("à peu près le même", "about the same"), tr("plus haut", "higher")]}
            right={rightBias}
            onAnswer={() => { guess("bias"); setBase(1); }}
            why={tr(`${four(stumps.bias2)} contre ${four(stump.bias2)}, alors que la variance passe de ${four(stump.variance)} à ${four(stumps.variance)}. Une moyenne de modèles qui ratent la même chose rate encore la même chose.`,
              `${four(stumps.bias2)} against ${four(stump.bias2)}, while the variance goes from ${four(stump.variance)} to ${four(stumps.variance)}. An average of models that miss the same thing still misses the same thing.`)} />
          <Do><Choice question={MODEL_Q} value={base} options={LESSON_OPTIONS} onChange={setBase} /></Do>
          <See>{tr(`${baseName.charAt(0).toUpperCase()}${baseName.slice(1)}. ${biasVarianceReading({ one, bag })}`, `${baseName.charAt(0).toUpperCase()}${baseName.slice(1)}. ${biasVarianceReading({ one, bag })}`)}</See>
        </Step>

        <Step title={tr("Des mois qui se suivent : tirer par blocs", "Months that follow one another: drawing in blocks")}
          keep={guessed.months ? tr("des observations qui se suivent ne se tirent pas une par une : on tire des blocs de mois voisins, dont la longueur reste un choix.", "observations that follow one another are not drawn one by one: you draw blocks of neighbouring months, whose length remains a choice.") : undefined}>
          <p>{tr(`Le bootstrap suppose des observations indépendantes. Dans une série mensuelle, chaque mois ressemble au précédent. Tirer ${MONTHS} mois un à un casse ce lien ; tirer des blocs de mois voisins le garde en partie.`,
            `The bootstrap assumes independent observations. In a monthly series, each month looks like the previous one. Drawing ${MONTHS} months one by one breaks that link; drawing blocks of neighbouring months keeps part of it.`)}</p>
          <Quiz question={tr(`Les ${MONTHS} mois se suivent. Tirés un à un, le bootstrap annonce, pour l’écart-type de la moyenne de la série, une valeur…`,
            `The ${MONTHS} months follow one another. Drawn one by one, the bootstrap reports, for the standard deviation of the series’ mean, a value that is…`)}
            options={[tr("trop petite : elle se croit plus sûre qu’elle n’est", "too small: it thinks it is surer than it is"), tr("à peu près juste", "about right"), tr("trop grande", "too large")]}
            right={rightMonths}
            onAnswer={() => { guess("months"); setBlock(12); }}
            why={tr(`${three(monthly)} annoncé, contre ${three(trueDeviation)} pour le vrai : en brisant le lien entre les mois, chaque tirage a l’air plus calme que la série.`,
              `${three(monthly)} reported, against ${three(trueDeviation)} for the true one: by breaking the link between months, each draw looks calmer than the series.`)} />
          <Do><Slider question={BLOCK_Q} value={BLOCKS.indexOf(block)} output={String(block)} min={0} max={BLOCKS.length - 1} ends={["1", "24"]} onChange={(i) => setBlock(BLOCKS[i])} /></Do>
          <See>{block === 1
            ? tr(`Mois par mois : le bootstrap annonce ${three(blocked)}, le vrai vaut ${three(trueDeviation)}.`, `Month by month: the bootstrap reports ${three(blocked)}, the true value is ${three(trueDeviation)}.`)
            : tr(`Blocs de ${block} mois : le bootstrap annonce ${three(blocked)}, le vrai vaut ${three(trueDeviation)}.`, `Blocks of ${block} months: the bootstrap reports ${three(blocked)}, the true value is ${three(trueDeviation)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`On moyenne 100 droites, apprises chacune sur un tirage de l’échantillon. L’erreur sur des points neufs, ${three(line)} pour une droite apprise une fois, devient…`,
            `100 lines are averaged, each trained on a draw of the sample. The error on new points, ${three(line)} for a line trained once, becomes…`),
          options: [tr("bien plus basse", "much lower"), tr("presque la même", "almost the same")], right: rightLine,
          why: tr(`${three(lines)}. Une droite change à peine d’un tirage à l’autre : il n’y a presque pas de variance à enlever.`,
            `${three(lines)}. A line barely changes from one draw to the next: there is almost no variance to remove.`),
        },
        {
          question: tr("Chaque arbre est appris sur tout l’échantillon, sans remise. La moyenne de 100 arbres vaut…", "Each tree is trained on the whole sample, without replacement. The average of 100 trees is worth…"),
          options: [tr("mieux qu’un seul arbre", "better than a single tree"), tr("exactement un seul arbre", "exactly a single tree")], right: identical ? 1 : 0,
          why: tr(`${distinct(copies.models)} arbre${distinct(copies.models) > 1 ? "s" : ""} différent${distinct(copies.models) > 1 ? "s" : ""} sur 100 : erreur ${three(copiesError)}, comme l’arbre appris une fois (${three(single)}). Sans tirage au sort, les arbres sont des copies et rien ne se compense.`,
            `${distinct(copies.models)} different tree${distinct(copies.models) > 1 ? "s" : ""} out of 100: error ${three(copiesError)}, like the tree trained once (${three(single)}). Without a random draw, the trees are copies and nothing offsets.`),
        },
        {
          question: tr("Les B modèles ont la même variance σ² et une corrélation ρ deux à deux. Quand B devient très grand, la variance de la moyenne tend vers…", "The B models have the same variance σ² and a pairwise correlation ρ. When B becomes very large, the variance of the average tends to…"),
          options: [tr("0", "0"), tr("ρσ²", "ρσ²")], right: 1,
          why: tr(`ρσ² + (1 − ρ)σ²/B : le second terme disparaît, pas le premier. Avec ρ = 0,3, 100 modèles laissent déjà ${num(0.3 + 0.7 / 100, 2)} de la variance d’un seul. Des arbres moins semblables font mieux : c’est l’idée de la forêt aléatoire.`,
            `ρσ² + (1 − ρ)σ²/B: the second term vanishes, not the first. With ρ = 0.3, 100 models already leave ${num(0.3 + 0.7 / 100, 2)} of a single one’s variance. Trees that look less alike do better: this is the idea of the random forest.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un tirage avec remise laisse de côté environ 37 % des observations.", "A draw with replacement leaves out about 37% of the observations.")}</li>
          <li>{tr("Le bagging apprend le même modèle sur des tirages différents, puis fait la moyenne.", "Bagging trains the same model on different draws, then averages.")}</li>
          <li>{tr("La moyenne enlève de la variance, pas le biais : il faut partir d’un modèle peu biaisé et qui varie beaucoup, comme un arbre assez profond.", "Averaging removes variance, not bias: start from a model with little bias that varies a lot, like a fairly deep tree.")}</li>
          <li>{tr("Des observations qui se suivent ne se tirent pas une par une : on tire des blocs.", "Observations that follow one another are not drawn one by one: you draw blocks.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, le calcul à la main, ce que la moyenne apporte et les pièges", "The idea in plain words, the formula live, the hand calculation, what averaging brings and the pitfalls")}</summary>
          <Deeper size={size} looked={looked} left={left} />
        </details>
      </div>
    </>
  );
}
