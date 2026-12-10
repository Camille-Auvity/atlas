import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { FeaturePlane } from "../../components/lab/FeaturePlane";
import { HeatCells } from "../../components/lab/HeatCells";
import { forestRun, forestWeights } from "../../lib/challenges/trees";
import { forestProbability, outOfBag } from "../../lib/demos/cart";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { forestReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { B, CLIENT_Q, MEASURE_Q, percent, SIZE_ENDS, SIZE_Q, TRIES_OPTIONS, TRIES_Q } from "./settings";
import { averageOf, useMaps } from "./maps";
import { Boundary, ErrorCurves, Importance, PointsLegend, TreeAndAverage, Votes } from "./views";
import { dmath } from "../../lib/dmath";

const noiseShare = (by: "impurity" | "permutation", w: ReturnType<typeof forestWeights>) => {
  if (by === "impurity") return w.impurity[2] + w.impurity[3];
  const useful = w.permutation.map((v) => Math.max(0, v));
  return (useful[2] + useful[3]) / useful.reduce((s, v) => s + v, 0);
};

/** The lesson of the random forest: a tree per draw, how many, trees that look less alike, the out-of-bag error, which columns count. */
export function ForestLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [size, setSize] = useState(1);
  const [tries, setTries] = useState<1 | 2>(2);
  const [selected, setSelected] = useState(0);
  const [measure, setMeasure] = useState<"impurity" | "permutation">("impurity");
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated clients, not written down.
  const run = forestRun(1);
  const bagging = forestRun(2);
  const { rows, forest, history, alone, rho } = run;
  const { maps, average } = useMaps(forest, size);
  const full = useMemo(() => averageOf(maps, B), [maps]);
  const now = history[size - 1];
  const final = history[B - 1];
  const gain = alone - final.test;
  const rightGain = gain > alone / 2 ? 2 : gain > 0.02 ? 1 : 0;

  const ten = history[9];
  const drop = ten.test - final.test;
  const rightDrop = drop >= 0.03 ? 0 : drop >= 0.01 ? 1 : 2;
  const plateau = history.findIndex((h) => h.test <= final.test + 0.005) + 1;

  const showing = forestRun(tries);
  const rival = forestRun(3 - tries);
  const floor = (r: number, count: number) => r + (1 - r) / count;
  const rightRho = rho < bagging.rho - 0.05 ? 2 : rho > bagging.rho + 0.05 ? 0 : 1;

  const chosen = Math.min(selected, rows.length - 1);
  const unseen = outOfBag(forest, rows, B, chosen);
  const voted = forestProbability(forest, B, rows[chosen].x);
  const rightOob = Math.abs(final.oob - final.test) < Math.abs(final.training - final.test) ? 1 : 0;

  const weights = forestWeights();
  const impurityNoise = noiseShare("impurity", weights);
  const rightNoise = impurityNoise < 0.1 ? 0 : impurityNoise < 0.4 ? 1 : 2;
  const shownNoise = noiseShare(measure, weights);

  const absent = rows.reduce((s, _, i) => s + outOfBag(forest, rows, B, i).trees, 0) / rows.length;
  const missing = dmath.pow(1 - 1 / rows.length, rows.length);
  const rightAbsent = absent < 15 ? 0 : absent < 50 ? 1 : 2;
  const rises = Math.max(...history.slice(29).map((h) => h.test)) - final.test;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("arbres", "trees")} <b>{size} / {B}</b></span>
          <span>{tr("erreur sur du neuf", "error on new data")} <b>{percent(now.test)}</b></span>
          <span>{tr("un arbre seul, en moyenne", "a single tree, on average")} <b>{percent(alone)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("arbres", "trees")} <b>{size}</b></span>
          <span>{tr("sur du neuf", "on new data")} <b>{percent(now.test)}</b></span>
          <span>{tr("hors du sac", "out of bag")} <b>{percent(now.oob)}</b></span>
          <span>{tr("entraînement", "training")} <b>{percent(now.training)}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("variables à chaque coupe", "features at each cut")} <b>{tries === 1 ? tr("1, au sort", "1, at random") : tr("les 2", "both")}</b></span>
          <span>{tr("corrélation entre arbres ρ", "correlation between trees ρ")} <b>{num(showing.rho, 2)}</b></span>
          <span>{tr("plancher ρ + (1 − ρ)/B", "floor ρ + (1 − ρ)/B")} <b>{num(floor(showing.rho, B), 2)} σ²</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("client", "client")} <b>n° {chosen + 1}</b></span>
          <span>{tr("arbres qui ne l’ont jamais vu", "trees that never saw it")} <b>{unseen.trees} / {B}</b></span>
          <span>{tr("vote de toute la forêt", "vote of the whole forest")} <b>{percent(voted, 0)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("mesure", "measure")} <b>{measure === "impurity" ? tr("par impureté", "by impurity") : tr("par permutation", "by permutation")}</b></span>
        <span>{tr("part des deux colonnes de hasard", "share of the two noise columns")} <b>{percent(shownNoise, 0)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <TreeAndAverage rows={rows} forest={forest} maps={maps} average={average} size={size} selected={chosen} />}
      {active === 1 && <ErrorCurves history={history} selected={size} tries={1} onSelect={setSize} />}
      {active === 2 && <ErrorCurves history={showing.history} rival={rival.history} selected={B} tries={tries} />}
      {active === 3 && (
        <>
          <FeaturePlane label={tr("Moyenne des arbres, avec le client suivi", "Average of the trees, with the followed client")} rows={rows} selected={chosen} background={<HeatCells values={full} />}>
            <Boundary />
          </FeaturePlane>
          <PointsLegend />
          <Votes forest={forest} rows={rows} chosen={chosen} size={B} voted={voted} onSelect={() => undefined} />
        </>
      )}
      {active >= 4 && <Importance by={measure} values={weights} />}
    </>
  );

  const sizeSlider = <Slider question={SIZE_Q} value={size} min={1} max={B} ends={SIZE_ENDS} onChange={setSize} />;

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Chaque arbre apprend son tirage, la forêt fait la moyenne", "Each tree learns its draw, the forest averages")}
          keep={guessed.mean ? tr("la forêt répond par la moyenne d’arbres profonds, chacun appris sur un tirage avec remise : un arbre seul se trompe plus souvent, la moyenne moins.", "the forest answers with the average of deep trees, each trained on a draw with replacement: a single tree is wrong more often, the average less.") : undefined}>
          <p>{tr("Un arbre profond colle aux clients qui lui ont servi à apprendre : il change beaucoup d’un échantillon à l’autre. La forêt en entraîne une centaine, chacun sur un tirage avec remise des mêmes clients, et fait la moyenne de leurs réponses. À gauche, un arbre et son tirage ; à droite, la moyenne.",
            "A deep tree clings to the clients it learned from: it changes a lot from one sample to the next. The forest trains about a hundred, each on a draw with replacement of the same clients, and averages their answers. On the left, a tree and its draw; on the right, the average.")}</p>
          <Quiz question={tr(`Un arbre profond seul se trompe en moyenne sur ${percent(alone)} des clients neufs. La moyenne des ${B} arbres de la forêt se trompera sur…`,
            `A single deep tree is wrong on ${percent(alone)} of new clients on average. The average of the forest’s ${B} trees will be wrong on…`)}
            options={[tr("à peu près autant", "about as many"), tr("plusieurs points de moins", "several points fewer"), tr("moins de la moitié", "less than half as many")]}
            right={rightGain}
            onAnswer={() => { guess("mean"); setSize(B); }}
            why={tr(`${percent(final.test)} : ${num(gain * 100, 1)} points de moins. Chaque arbre a peu de biais mais beaucoup de variance ; la moyenne enlève une partie de cette variance.`,
              `${percent(final.test)}: ${num(gain * 100, 1)} points fewer. Each tree has little bias but a lot of variance; averaging removes part of that variance.`)} />
          <Do>{sizeSlider}</Do>
          <See>{tr(`${size} arbre${size > 1 ? "s" : ""} : ${percent(now.test)} d’erreur sur du neuf. ${forestReading(size, now.test, alone)}`,
            `${size} ${size > 1 ? "trees" : "tree"}: ${percent(now.test)} error on new data. ${forestReading(size, now.test, alone)}`)}</See>
        </Step>

        <Step title={tr("Combien d’arbres : l’erreur baisse, puis se stabilise", "How many trees: the error falls, then levels off")}
          keep={guessed.count ? tr("l’erreur baisse vite avec les premiers arbres puis se stabilise : ajouter des arbres ne fait pas sur-apprendre.", "the error falls fast with the first trees then levels off: adding trees does not overfit.") : undefined}>
          <p>{tr("Chaque arbre de plus fait baisser la variance de la moyenne, de moins en moins. La courbe corail est l’erreur sur des clients neufs ; la courbe ambre, l’erreur hors du sac, mesurée sans les toucher ; la courbe verte, l’erreur sur les clients d’entraînement.",
            "Each extra tree lowers the variance of the average, less and less. The coral curve is the error on new clients; the amber curve, the out-of-bag error, measured without touching them; the green curve, the error on the training clients.")}</p>
          <Quiz question={tr(`Avec 10 arbres, l’erreur sur du neuf est de ${percent(ten.test)} (contre ${percent(history[0].test)} avec un seul). Entre 10 et ${B} arbres, elle baissera encore…`,
            `With 10 trees, the error on new data is ${percent(ten.test)} (against ${percent(history[0].test)} with one). Between 10 and ${B} trees, it will fall by…`)}
            options={[tr("de plus de 3 points", "more than 3 points"), tr("de 1 à 3 points", "1 to 3 points"), tr("de moins d’1 point", "less than 1 point")]}
            right={rightDrop}
            onAnswer={() => { guess("count"); setSize(B); }}
            why={tr(`${percent(final.test)} avec ${B} arbres, ${num(drop * 100, 1)} points de moins. La forêt est déjà à ${percent(history[plateau - 1].test)} dès ${plateau} arbres : au-delà, ajouter des arbres coûte du temps pour presque rien.`,
              `${percent(final.test)} with ${B} trees, ${num(drop * 100, 1)} points fewer. The forest is already at ${percent(history[plateau - 1].test)} from ${plateau} trees: beyond that, adding trees costs time for almost nothing.`)} />
          <Do>{sizeSlider}</Do>
          <See>{tr(`${size} arbre${size > 1 ? "s" : ""} : ${percent(now.test)} sur du neuf, ${percent(now.oob)} hors du sac, ${percent(now.training)} à l’entraînement.`,
            `${size} ${size > 1 ? "trees" : "tree"}: ${percent(now.test)} on new data, ${percent(now.oob)} out of bag, ${percent(now.training)} on training.`)}</See>
        </Step>

        <Step title={tr("Des arbres moins semblables font une meilleure moyenne", "Trees that look less alike average better")}
          keep={guessed.tries ? tr("tirer au sort la variable de chaque coupe rend les arbres moins semblables : la corrélation ρ baisse, et avec elle le plancher ρσ² que plus d’arbres n’enlèvent pas.", "drawing at random the feature of each cut makes the trees less alike: the correlation ρ falls, and with it the floor ρσ² that more trees do not remove.") : undefined}>
          <p>{tr("Si tous les arbres se ressemblent, leur moyenne ne vaut pas mieux qu’un seul : la variance de la moyenne est ρσ² + (1 − ρ)σ²/B, et plus d’arbres n’enlèvent que le second terme. Le bagging laisse chaque coupe choisir entre les 2 variables ; la forêt aléatoire n’en propose qu’une, tirée au sort.",
            "If all the trees look alike, their average is worth no more than one: the variance of the average is ρσ² + (1 − ρ)σ²/B, and more trees remove only the second term. Bagging lets each cut choose between the 2 features; the random forest offers only one, drawn at random.")}</p>
          <Quiz question={tr(`Avec le bagging, la corrélation entre arbres vaut ρ = ${num(bagging.rho, 2)}. Avec une seule variable tirée au sort à chaque coupe, elle sera…`,
            `With bagging, the correlation between trees is ρ = ${num(bagging.rho, 2)}. With a single feature drawn at random at each cut, it will be…`)}
            options={[tr("plus haute", "higher"), tr("la même", "the same"), tr("plus basse", "lower")]}
            right={rightRho}
            onAnswer={() => { guess("tries"); setTries(1); }}
            why={tr(`ρ = ${num(rho, 2)} contre ${num(bagging.rho, 2)} : le plancher passe de ${num(floor(bagging.rho, B), 2)} σ² à ${num(floor(rho, B), 2)} σ². L’erreur sur du neuf passe de ${percent(bagging.history[B - 1].test)} à ${percent(final.test)}.`,
              `ρ = ${num(rho, 2)} against ${num(bagging.rho, 2)}: the floor goes from ${num(floor(bagging.rho, B), 2)} σ² to ${num(floor(rho, B), 2)} σ². The error on new data goes from ${percent(bagging.history[B - 1].test)} to ${percent(final.test)}.`)} />
          <Do><Choice question={TRIES_Q} value={tries} options={TRIES_OPTIONS} onChange={setTries} /></Do>
          <See>{tr(`${tries === 1 ? "Forêt aléatoire" : "Bagging"} : ρ = ${num(showing.rho, 2)}, plancher ${num(floor(showing.rho, B), 2)} σ², ${percent(showing.history[B - 1].test)} d’erreur sur du neuf avec ${B} arbres.`,
            `${tries === 1 ? "Random forest" : "Bagging"}: ρ = ${num(showing.rho, 2)}, floor ${num(floor(showing.rho, B), 2)} σ², ${percent(showing.history[B - 1].test)} error on new data with ${B} trees.`)}</See>
        </Step>

        <Step title={tr("L’erreur hors du sac : une note gratuite", "The out-of-bag error: a free score")}
          keep={guessed.oob ? tr("les clients qu’un arbre n’a pas tirés lui sont neufs : leur vote, sans toucher à un jeu de test, donne une note honnête, l’erreur hors du sac.", "the clients a tree did not draw are new to it: their vote, without touching a test set, gives an honest score, the out-of-bag error.") : undefined}>
          <p>{tr(`Un tirage de ${rows.length} clients parmi ${rows.length} en laisse de côté environ 37 %. Pour un client donné, les arbres qui ne l’ont jamais vu peuvent donc voter comme sur un client neuf. Choisissez un client : chaque carré est un arbre, creux s’il ne l’a pas vu.`,
            `A draw of ${rows.length} clients out of ${rows.length} leaves out about 37% of them. For a given client, the trees that never saw it can vote as on a new client. Pick a client: each square is a tree, hollow if it did not see it.`)}</p>
          <Quiz question={tr(`La forêt se trompe sur ${percent(final.training)} des clients qui ont servi à l’apprendre. Pour estimer son erreur sur du neuf sans mettre de côté un jeu de test, il vaut mieux se fier à…`,
            `The forest is wrong on ${percent(final.training)} of the clients it learned from. To estimate its error on new data without setting a test set aside, it is better to trust…`)}
            options={[tr("cette erreur d’entraînement", "this training error"), tr("l’erreur hors du sac", "the out-of-bag error")]}
            right={rightOob}
            onAnswer={() => guess("oob")}
            why={tr(`Hors du sac : ${percent(final.oob)} ; sur du neuf : ${percent(final.test)} ; à l’entraînement : ${percent(final.training)}. Chaque client a été appris par la plupart des arbres : l’erreur d’entraînement ne veut rien dire.`,
              `Out of bag: ${percent(final.oob)}; on new data: ${percent(final.test)}; on training: ${percent(final.training)}. Every client was learned by most of the trees: the training error means nothing.`)} />
          <Do><Slider question={CLIENT_Q} value={chosen + 1} output={`n° ${chosen + 1}`} min={1} max={rows.length} ends={[tr("le premier", "the first"), tr("le dernier", "the last")]} onChange={(v) => setSelected(v - 1)} /></Do>
          <See>{tr(`Client n° ${chosen + 1}, ${rows[chosen].y === 1 ? "en défaut" : "remboursé"} : ${unseen.trees} arbres sur ${B} ne l’ont jamais vu${unseen.trees ? `, et votent ${percent(unseen.p, 0)} de défaut` : ""}. La forêt entière vote ${percent(voted, 0)}.`,
            `Client no. ${chosen + 1}, ${rows[chosen].y === 1 ? "in default" : "repaid"}: ${unseen.trees} trees out of ${B} never saw it${unseen.trees ? `, and vote ${percent(unseen.p, 0)} default` : ""}. The whole forest votes ${percent(voted, 0)}.`)}</See>
        </Step>

        <Step title={tr("Quelles colonnes comptent : l’importance par permutation", "Which columns count: importance by permutation")}
          keep={guessed.noise ? tr("l’importance par impureté donne du poids à des colonnes de pur hasard ; la permutation, sur du neuf, mesure ce que chaque colonne apporte vraiment.", "importance by impurity gives weight to columns of pure noise; permutation, on new data, measures what each column really brings.") : undefined}>
          <p>{tr("On ajoute aux deux variables deux colonnes de pur hasard : une continue, une oui / non. Une bonne mesure d’importance doit les ignorer. Par impureté, on additionne ce que chaque colonne a fait gagner à chaque coupe, sur l’entraînement. Par permutation, on mélange une colonne sur des clients neufs et on mesure de combien l’erreur monte.",
            "We add two columns of pure noise to the two features: a continuous one, a yes / no one. A good importance measure should ignore them. By impurity, we add up what each column gained at each cut, on the training set. By permutation, we shuffle a column on new clients and measure how much the error rises.")}</p>
          <Quiz question={tr("Mesurée par impureté, quelle part de l’importance les deux colonnes de pur hasard reçoivent-elles ?", "Measured by impurity, what share of the importance do the two columns of pure noise get?")}
            options={[tr("moins de 10 %", "under 10%"), tr("de 10 à 40 %", "10 to 40%"), tr("plus de 40 %", "more than 40%")]}
            right={rightNoise}
            onAnswer={() => guess("noise")}
            why={tr(`${percent(impurityNoise, 0)} : l’entraînement a trouvé des coupes utiles dans du hasard. Par permutation, mélanger ces colonnes change l’erreur sur du neuf de ${num(weights.permutation[2] * 100, 1)} et ${num(weights.permutation[3] * 100, 1)} points : elles ne servent à rien.`,
              `${percent(impurityNoise, 0)}: the training set found useful-looking cuts in noise. By permutation, shuffling these columns changes the error on new data by ${num(weights.permutation[2] * 100, 1)} and ${num(weights.permutation[3] * 100, 1)} points: they are useless.`)} />
          <Do><Choice question={MEASURE_Q} value={measure} options={[["impurity", tr("par impureté", "by impurity")], ["permutation", tr("par permutation", "by permutation")]]} onChange={setMeasure} /></Do>
          <See>{measure === "impurity"
            ? tr(`Par impureté, les deux colonnes de hasard reçoivent ${percent(shownNoise, 0)} de l’importance.`, `By impurity, the two noise columns get ${percent(shownNoise, 0)} of the importance.`)
            : tr(`Par permutation, elles reçoivent ${percent(shownNoise, 0)} de l’importance : mélangées, elles ne changent rien à l’erreur sur du neuf.`, `By permutation, they get ${percent(shownNoise, 0)} of the importance: shuffled, they change nothing in the error on new data.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Chaque arbre est appris sur un tirage de ${rows.length} clients parmi ${rows.length}. Sur les ${B} arbres, un client donné est absent d’environ combien d’entre eux ?`,
            `Each tree is trained on a draw of ${rows.length} clients out of ${rows.length}. Out of the ${B} trees, a given client is missing from about how many of them?`),
          options: [tr("5", "5"), tr("37", "37"), tr("63", "63")], right: rightAbsent,
          why: tr(`${num(absent, 1)} en moyenne : (1 − 1/${rows.length})^${rows.length} ≈ ${num(missing, 3)}, soit environ 37 % des arbres. Ce sont ces arbres qui donnent l’erreur hors du sac.`,
            `${num(absent, 1)} on average: (1 − 1/${rows.length})^${rows.length} ≈ ${num(missing, 3)}, about 37% of the trees. These are the trees that give the out-of-bag error.`),
        },
        {
          question: tr(`La forêt de ${B} arbres se trompe sur ${percent(final.training, 0)} des clients d’entraînement. Faut-il s’en réjouir ?`,
            `The forest of ${B} trees is wrong on ${percent(final.training, 0)} of the training clients. Is that a reason to celebrate?`),
          options: [tr("Oui : elle connaît tous ses clients", "Yes: it knows all its clients"), tr("Non : chaque client a été vu par la plupart des arbres", "No: every client was seen by most of the trees")], right: final.training < final.test - 0.03 ? 1 : 0,
          why: tr(`Sur du neuf elle se trompe sur ${percent(final.test)}, et hors du sac sur ${percent(final.oob)}.`, `On new data it is wrong on ${percent(final.test)}, and out of bag on ${percent(final.oob)}.`),
        },
        {
          question: tr(`À partir de ${plateau} arbres, la forêt se trompe sur ${percent(history[plateau - 1].test)} des clients neufs. Avec ${B} arbres, l’erreur sera…`,
            `From ${plateau} trees on, the forest is wrong on ${percent(history[plateau - 1].test)} of new clients. With ${B} trees, the error will be…`),
          options: [tr("plus haute : trop d’arbres font sur-apprendre", "higher: too many trees overfit"), tr("à peu près la même : la courbe se stabilise", "about the same: the curve levels off")], right: rises > 0.01 ? 0 : 1,
          why: tr(`${percent(final.test)}. Au-delà, l’erreur reste entre ${percent(final.test)} et ${percent(final.test + rises)} : ajouter des arbres ne fait pas sur-apprendre, cela baisse seulement la part de variance qui n’est pas commune aux arbres.`,
            `${percent(final.test)}. Beyond that, the error stays between ${percent(final.test)} and ${percent(final.test + rises)}: adding trees does not overfit, it only lowers the share of variance the trees do not have in common.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Chaque arbre est appris sur un tirage avec remise ; la forêt répond par la moyenne des arbres.", "Each tree is learned on a draw with replacement; the forest answers with the average of the trees.")}</li>
          <li>{tr("La moyenne ne réduit la variance que si les arbres diffèrent : tirer les variables au sort les décorrèle.", "Averaging only reduces variance if the trees differ: drawing features at random decorrelates them.")}</li>
          <li>{tr("Les points qu’un arbre n’a jamais vus donnent une erreur de validation gratuite, hors du sac.", "The points a tree has never seen give a free validation error, out of bag.")}</li>
          <li>{tr("L’importance par impureté est trompeuse ; celle par permutation, sur du neuf, ignore les colonnes de hasard.", "Importance by impurity is misleading; by permutation, on new data, it ignores the random columns.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, un vote compté à la main et les pièges", "The idea in plain words, the formula live, a vote counted by hand and the pitfalls")}</summary>
          <Deeper rows={rows} forest={forest} rho={rho} size={size} chosen={chosen} />
        </details>
      </div>
    </>
  );
}
