import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { BORROWERS, KNN_CHALLENGES, knnRun, UNITS, type MapRun, type TimeRun } from "../../lib/challenges/knn";
import { errorsByK, nearest } from "../../lib/demos/knn";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { chooseReading, dimensionReading, neighbourReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import {
  ADDED, COLUMNS_Q, defaultShare, errorCurves, FIRST_CLIENT, FIRST_K, K_ENDS, K_Q, MOST_K, ODD, percent, SPLIT_Q, sweep, SWEEP_K, WRITE_Q, X1_Q, X2_Q,
} from "./settings";
import { ByAddedColumns, Challenged, ErrorsByK, Neighbours } from "./views";

const [, UNITS_CHALLENGE, TIME_CHALLENGE] = KNN_CHALLENGES;
const WRITTEN = { k: FIRST_K, standard: false, split: "random" as const };
const STANDARD = { ...WRITTEN, standard: true };
const RANDOM = { k: 1, standard: true, split: "random" as const };
const CHRONOLOGICAL = { ...RANDOM, split: "time" as const };

/** The lesson of the k nearest neighbours: the vote, the choice of k, the units, the dimension, the time. */
export function KnnLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [client, setClient] = useState<[number, number]>(FIRST_CLIENT);
  const [k, setK] = useState(FIRST_K);
  const [standard, setStandard] = useState(true);
  const [added, setAdded] = useState(0);
  const [split, setSplit] = useState<"random" | "time">("random");
  // Each sentence to keep that would give a question's answer away waits until that question is answered.
  const [guessed, setGuessed] = useState<Record<string, boolean>>({});
  const guess = (id: string) => setGuessed((g) => ({ ...g, [id]: true }));

  // Every answer below is read from the simulated clients, not written down.
  const close = useMemo(() => nearest(BORROWERS.train, client, k), [client, k]);
  const defaults = close.filter((n) => BORROWERS.train[n.index].y === 1).length;
  const first = nearest(BORROWERS.train, FIRST_CLIENT, FIRST_K).filter((n) => BORROWERS.train[n.index].y === 1).length;
  const rightVote = first < 5 ? 0 : first <= 10 ? 1 : 2;
  const { train, fresh, best } = errorCurves();
  const at = ODD.indexOf(k);
  const bestAt = ODD.indexOf(best);
  const trainError = errorsByK(BORROWERS.train, BORROWERS.train, [k])[0];
  const newError = errorsByK(BORROWERS.train, BORROWERS.test, [k])[0];
  const rightOne = fresh[0] < 0.1 ? 0 : fresh[0] < 0.2 ? 1 : 2;

  const asWritten = knnRun("units", WRITTEN) as MapRun;
  const scaled = knnRun("units", STANDARD) as MapRun;
  const shown = standard ? scaled : asWritten;
  const rightUnits = asWritten.test < 0.2 ? 0 : asWritten.test < 0.3 ? 1 : 2;

  const { error, near } = sweep();
  const mostAt = ADDED.length - 1;
  const rightColumns = error[mostAt] < error[0] * 1.2 ? 0 : error[mostAt] < defaultShare ? 1 : 2;

  const random = knnRun("time", RANDOM) as TimeRun;
  const chronological = knnRun("time", CHRONOLOGICAL) as TimeRun;
  const shownMonths = split === "time" ? chronological : random;
  const rightMonths = chronological.score < 0 ? 2 : chronological.score < 0.9 ? 1 : 0;

  const readout = (active: number) => {
    if (active === 0) {
      return (
        <div className="lesson-readout">
          <span>{tr("voisins en défaut", "neighbors in default")} <b>{defaults} / {k}</b></span>
          <span>{tr("probabilité estimée", "estimated probability")} <b>{percent(defaults / k, 0)}</b></span>
        </div>
      );
    }
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>k <b>{k}</b></span>
          <span>{tr("entraînement", "training")} <b>{percent(train[at])}</b></span>
          <span>{tr("nouveaux clients", "new clients")} <b>{percent(fresh[at])}</b></span>
          <span>{tr("k choisi par validation croisée", "k chosen by cross-validation")} <b>{best}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("colonnes", "columns")} <b>{standard ? tr("standardisées", "standardized") : tr("telles qu’écrites", "as written")}</b></span>
          <span>{tr("nouveaux clients mal classés", "new clients misclassified")} <b>{percent(shown.test)}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("colonnes en tout", "columns in all")} <b>{2 + ADDED[added]}</b></span>
          <span>{tr("nouveaux clients mal classés", "new clients misclassified")} <b>{percent(error[added])}</b></span>
          <span>{tr("toujours « sans défaut »", "always “no default”")} <b>{percent(defaultShare)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("mois de test", "test months")} <b>{split === "time" ? tr("les derniers", "the last ones") : tr("tirés au hasard", "drawn at random")}</b></span>
        <span>R² <b>{num(shownMonths.score, 3)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 0 && <Neighbours client={client} k={k} onSelect={setClient} />}
      {active === 1 && <ErrorsByK k={k} onSelect={setK} />}
      {active === 2 && <Challenged challenge={UNITS_CHALLENGE} knobs={standard ? STANDARD : WRITTEN} />}
      {active === 3 && <ByAddedColumns added={added} />}
      {active === 4 && <Challenged challenge={TIME_CHALLENGE} knobs={split === "time" ? CHRONOLOGICAL : RANDOM} />}
    </>
  );

  const kSlider = <Slider question={K_Q} value={k} output={String(k)} min={1} max={MOST_K} step={2} ends={K_ENDS} onChange={setK} />;

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Voter parmi les voisins", "Voting among the neighbors")}
          keep={guessed.vote ? tr("un cas nouveau reçoit le vote de ses k plus proches voisins : la part de défauts parmi eux est la probabilité estimée.", "a new case receives the vote of its k nearest neighbors: the share of defaults among them is the estimated probability.") : undefined}>
          <p>{tr("Un nouveau client demande un prêt. Pour juger son risque, on ne cherche aucune règle : on regarde les anciens clients qui lui ressemblent le plus, ses voisins sur le plan, et on les laisse voter. Le losange est le nouveau client, les traits mènent à ses voisins.",
            "A new client asks for a loan. To judge their risk, we look for no rule: we look at the past clients most like them, their neighbors on the map, and let them vote. The diamond is the new client, the lines lead to its neighbors.")}</p>
          <Quiz question={tr(`Le nouveau client est en (${num(FIRST_CLIENT[0], 2)} ; ${num(FIRST_CLIENT[1], 2)}). Parmi ses ${FIRST_K} plus proches voisins, combien ont fait défaut ?`,
            `The new client is at (${num(FIRST_CLIENT[0], 2)}, ${num(FIRST_CLIENT[1], 2)}). Among its ${FIRST_K} nearest neighbors, how many defaulted?`)}
            options={[tr("moins de 5", "fewer than 5"), tr("entre 5 et 10", "between 5 and 10"), tr("plus de 10", "more than 10")]}
            right={rightVote}
            onAnswer={() => { guess("vote"); setClient(FIRST_CLIENT); setK(FIRST_K); }}
            why={tr(`${first} sur ${FIRST_K}, soit ${percent(first / FIRST_K, 0)} : c’est la probabilité de défaut estimée, et le modèle classe ce client « ${first > FIRST_K / 2 ? "défaut" : "sans défaut"} ».`,
              `${first} out of ${FIRST_K}, that is ${percent(first / FIRST_K, 0)}: this is the estimated probability of default, and the model classes this client “${first > FIRST_K / 2 ? "default" : "no default"}”.`)} />
          <Do>
            {kSlider}
            <Slider question={X1_Q} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([next, client[1]])} />
            <Slider question={X2_Q} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01} onChange={(next) => setClient([client[0], next])} />
          </Do>
          <See>{tr(`${defaults} voisin${defaults > 1 ? "s" : ""} sur ${k} ${defaults > 1 ? "ont" : "a"} fait défaut : probabilité estimée de ${percent(defaults / k, 0)}. ${neighbourReading({ share: defaults / k, k })}`,
            `${defaults} neighbor${defaults === 1 ? "" : "s"} out of ${k} defaulted: estimated probability of ${percent(defaults / k, 0)}. ${neighbourReading({ share: defaults / k, k })}`)}</See>
        </Step>

        <Step title={tr("Choisir k : trop petit apprend le bruit, trop grand l’oublie", "Choosing k: too small learns the noise, too large forgets it")}
          keep={guessed.k ? tr("k règle la souplesse : petit, la frontière suit le bruit ; grand, elle s’aplatit vers la réponse majoritaire. Il se choisit par validation.", "k sets the flexibility: small, the boundary follows the noise; large, it flattens toward the majority answer. It is chosen by validation.") : undefined}>
          <p>{tr("Avec un seul voisin, chaque exception dessine son île : le modèle recopie ses anciens clients, bruit compris. Avec presque tous les clients, le vote finit par répondre toujours la même chose. Entre les deux, un k donne la plus petite erreur sur de nouveaux clients.",
            "With a single neighbor, every exception draws its own island: the model copies its past clients, noise included. With nearly all the clients, the vote ends up always answering the same thing. In between, one k gives the smallest error on new clients.")}</p>
          <Quiz question={tr(`Avec k = 1, aucun client d’entraînement n’est mal classé : chacun est son propre voisin. Sur ${BORROWERS.test.length} nouveaux clients, l’erreur sera…`,
            `With k = 1, no training client is misclassified: each is its own neighbor. On ${BORROWERS.test.length} new clients, the error will be…`)}
            options={[tr("sous 10 %", "under 10%"), tr("entre 10 et 20 %", "between 10 and 20%"), tr("au-dessus de 20 %", "above 20%")]}
            right={rightOne}
            onAnswer={() => { guess("k"); setK(1); }}
            why={tr(`${percent(fresh[0])}, contre ${percent(fresh[bestAt])} avec k = ${best}, le k choisi par validation croisée : le vote suit le bruit de l’entraînement.`,
              `${percent(fresh[0])}, against ${percent(fresh[bestAt])} with k = ${best}, the k chosen by cross-validation: the vote follows the noise of the training set.`)} />
          <Do>{kSlider}</Do>
          <See>{tr(`k = ${k} : ${percent(trainError)} d’erreur à l’entraînement, ${percent(newError)} sur de nouveaux clients. ${chooseReading({ k, best, error: newError, reference: fresh[bestAt] })}`,
            `k = ${k}: ${percent(trainError)} error on the training set, ${percent(newError)} on new clients. ${chooseReading({ k, best, error: newError, reference: fresh[bestAt] })}`)}</See>
        </Step>

        <Step title={tr("Des unités qui écrasent la distance", "Units that swamp the distance")}
          keep={guessed.units ? tr("la distance dépend des unités : standardisez les colonnes, avec les moyennes et écarts-types de l’entraînement.", "distance depends on units: standardize the columns, with the means and standard deviations of the training set.") : undefined}>
          <p>{tr(`Un voisin est un client à petite distance. Si la première colonne est écrite dans une unité ${UNITS} fois plus petite, ses écarts se comptent en centaines et ceux de la seconde en fractions : la distance ne voit plus que la première.`,
            `A neighbor is a client at a small distance. If the first column is written in a unit ${UNITS} times smaller, its gaps are counted in hundreds and those of the second in fractions: the distance only sees the first.`)}</p>
          <Quiz question={tr(`Avec k = ${FIRST_K} et des colonnes standardisées, ${percent(scaled.test)} des nouveaux clients sont mal classés. Si l’on écrit la première colonne dans l’unité ${UNITS} fois plus petite, sans standardiser, l’erreur sera…`,
            `With k = ${FIRST_K} and standardized columns, ${percent(scaled.test)} of new clients are misclassified. If the first column is written in the unit ${UNITS} times smaller, without standardizing, the error will be…`)}
            options={[tr("à peu près la même", "about the same"), tr("entre 20 et 30 %", "between 20 and 30%"), tr("plus de 30 %", "more than 30%")]}
            right={rightUnits}
            onAnswer={() => { guess("units"); setStandard(false); }}
            why={tr(`${percent(asWritten.test)}, contre ${percent(scaled.test)} : les voisins ne sont plus choisis que sur la première colonne, la seconde ne compte plus.`,
              `${percent(asWritten.test)}, against ${percent(scaled.test)}: the neighbors are only chosen on the first column, the second no longer counts.`)} />
          <Do><Choice question={WRITE_Q} value={standard} options={[[false, tr("telles qu’écrites", "as written")], [true, tr("standardisées", "standardized")]]} onChange={setStandard} /></Do>
          <See>{standard
            ? tr(`Colonnes standardisées : ${percent(shown.test)} de nouveaux clients mal classés. Chaque colonne pèse de nouveau dans la distance.`, `Standardized columns: ${percent(shown.test)} of new clients misclassified. Each column counts in the distance again.`)
            : tr(`Colonnes telles qu’écrites : ${percent(shown.test)} de nouveaux clients mal classés. La première colonne décide seule : la frontière est faite de bandes verticales.`, `Columns as written: ${percent(shown.test)} of new clients misclassified. The first column decides alone: the boundary is made of vertical bands.`)}</See>
        </Step>

        <Step title={tr("Trop de colonnes : la malédiction de la dimension", "Too many columns: the curse of dimensionality")}
          keep={guessed.columns ? tr("avec beaucoup de colonnes, les « plus proches » voisins ne sont plus proches : c’est la malédiction de la dimension.", "with many columns, the “nearest” neighbors are no longer near: that is the curse of dimensionality.") : undefined}>
          <p>{tr("Ajoutons à chaque client des colonnes tirées au hasard, sans aucun rapport avec le défaut. La distance les compte comme les autres : le bruit s’additionne et noie les deux colonnes utiles. Le plus proche voisin est de moins en moins proche.",
            "Let us add to each client columns drawn at random, with no relation to default. The distance counts them like the others: the noise adds up and drowns the two useful columns. The nearest neighbor is less and less near.")}</p>
          <Quiz question={tr(`Avec ${SWEEP_K} voisins, l’erreur sur de nouveaux clients est de ${percent(error[0])}. On ajoute ${ADDED[mostAt]} colonnes sans rapport. Toujours répondre « sans défaut » se tromperait sur ${percent(defaultShare)}. L’erreur du vote sera…`,
            `With ${SWEEP_K} neighbors, the error on new clients is ${percent(error[0])}. We add ${ADDED[mostAt]} unrelated columns. Always answering “no default” would be wrong ${percent(defaultShare)} of the time. The error of the vote will be…`)}
            options={[tr("à peu près la même", "about the same"), tr("plus haute, mais meilleure que toujours répondre « sans défaut »", "higher, but better than always answering “no default”"), tr("pire que toujours répondre « sans défaut »", "worse than always answering “no default”")]}
            right={rightColumns}
            onAnswer={() => { guess("columns"); setAdded(mostAt); }}
            why={tr(`${percent(error[mostAt])} : le vote fait pire qu’une réponse constante. Le plus proche voisin est à ${percent(near[mostAt], 0)} de la distance moyenne, contre ${percent(near[0], 0)} avec les deux colonnes utiles.`,
              `${percent(error[mostAt])}: the vote does worse than a constant answer. The nearest neighbor is at ${percent(near[mostAt], 0)} of the average distance, against ${percent(near[0], 0)} with the two useful columns.`)} />
          <Do><Slider question={COLUMNS_Q} value={added} output={String(ADDED[added])} min={0} max={mostAt} ends={[tr("aucune", "none"), String(ADDED[mostAt])]} onChange={setAdded} /></Do>
          <See>{tr(`${2 + ADDED[added]} colonnes : ${percent(error[added])} d’erreur sur de nouveaux clients. ${dimensionReading({ extra: ADDED[added], near: near[added] })}`,
            `${2 + ADDED[added]} columns: ${percent(error[added])} error on new clients. ${dimensionReading({ extra: ADDED[added], near: near[added] })}`)}</See>
        </Step>

        <Step title={tr("Des mois qui se suivent : tester sur la suite", "Months that follow one another: testing on what comes next")}
          keep={guessed.time ? tr("sur des données dans le temps, testez sur les derniers mois : un test tiré au hasard est entouré de mois presque identiques et trompe.", "on data over time, test on the last months: a randomly drawn test is surrounded by almost identical months and misleads.") : undefined}>
          <p>{tr("Cinq voisins prédisent le niveau d’un indice à partir des prix et d’un taux. Chaque mois ressemble beaucoup à celui d’avant et à celui d’après : si le test est tiré au hasard, chaque mois de test a ses voisins presque identiques dans l’entraînement, et le modèle recopie.",
            "Five neighbors predict the level of an index from prices and a rate. Each month looks a lot like the one before and the one after: if the test is drawn at random, each test month has almost identical neighbors in the training set, and the model copies.")}</p>
          <Quiz question={tr(`Avec des mois de test tirés au hasard, le R² vaut ${num(random.score, 3)}. Testé sur les derniers mois, il sera…`,
            `With test months drawn at random, the R² is ${num(random.score, 3)}. Tested on the last months, it will be…`)}
            options={[tr("à peu près le même", "about the same"), tr("plus bas, mais positif", "lower, but positive"), tr("négatif : pire que répondre la moyenne", "negative: worse than answering the mean")]}
            right={rightMonths}
            onAnswer={() => { guess("time"); setSplit("time"); }}
            why={tr(`${num(chronological.score, 3)} : les voisins ne savent pas dépasser les niveaux déjà vus, et c’est le seul chiffre honnête.`,
              `${num(chronological.score, 3)}: the neighbors cannot go beyond the levels already seen, and that is the only honest figure.`)} />
          <Do><Choice question={SPLIT_Q} value={split} options={[["random", tr("au hasard", "at random")], ["time", tr("les derniers", "the last ones")]]} onChange={setSplit} /></Do>
          <See>{split === "time"
            ? tr(`Mois de test à la fin : R² de ${num(shownMonths.score, 3)}. Testé sur la suite, le modèle ne vaut rien.`, `Test months at the end: R² of ${num(shownMonths.score, 3)}. Tested on what comes next, the model is worthless.`)
            : tr(`Mois de test tirés au hasard : R² de ${num(shownMonths.score, 3)}. Trop beau pour une prévision.`, `Test months drawn at random: R² of ${num(shownMonths.score, 3)}. Too good for a forecast.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Avec k = 1, quelle part des clients d’entraînement est mal classée ?", "With k = 1, what share of the training clients is misclassified?"),
          options: [tr("autour de 25 %, comme sur les nouveaux clients", "around 25%, as on new clients"), tr("0 % : chaque client est son propre plus proche voisin", "0%: each client is its own nearest neighbor")], right: train[0] === 0 ? 1 : 0,
          why: tr(`${percent(train[0])} à l’entraînement, mais ${percent(fresh[0])} sur de nouveaux clients : l’erreur d’entraînement ne dit rien d’un vote à un seul voisin.`,
            `${percent(train[0])} on the training set, but ${percent(fresh[0])} on new clients: the training error says nothing about a one-neighbor vote.`),
        },
        {
          question: tr("Pour standardiser les colonnes, on calcule moyennes et écarts-types…", "To standardize the columns, we compute means and standard deviations…"),
          options: [tr("sur tout le jeu, test compris", "on the whole set, test included"), tr("sur l’entraînement seul, puis on applique ces valeurs au test", "on the training set alone, then apply those values to the test")], right: 1,
          why: tr("Le test doit rester inconnu au moment d’apprendre : ses clients ne servent ni aux moyennes ni aux écarts-types.", "The test must stay unknown when learning: its clients serve neither for the means nor for the standard deviations."),
        },
        {
          question: tr("Avec deux classes et k = 14, que peut-il arriver au vote ?", "With two classes and k = 14, what can happen to the vote?"),
          options: [tr("une égalité, sept voisins de chaque côté : on prend k impair pour l’éviter", "a tie, seven neighbors on each side: we take an odd k to avoid it"), tr("rien : le vote est toujours tranché", "nothing: the vote is always decided")], right: 0,
          why: tr("Avec un k pair, la moitié des voisins peut dire « défaut » et l’autre moitié « sans défaut ». Un k impair ne laisse jamais cette égalité.", "With an even k, half the neighbors can say “default” and the other half “no default”. An odd k never leaves this tie."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Les k plus proches voisins n’estiment aucun paramètre : un cas nouveau reçoit ce qu’ont reçu les k cas passés les plus semblables.", "k-nearest neighbors estimates no parameter: a new case receives what the k most similar past cases received.")}</li>
          <li>{tr("k règle la souplesse : petit, la frontière suit le bruit ; grand, elle s’aplatit vers la réponse majoritaire. Il se choisit par validation.", "k sets the flexibility: small, the boundary follows the noise; large, it flattens toward the majority answer. It is chosen by validation.")}</li>
          <li>{tr("La distance dépend des unités : standardisez les colonnes, avec les moyennes et écarts-types de l’entraînement.", "Distance depends on units: standardize the columns, with the means and standard deviations of the training set.")}</li>
          <li>{tr("Avec beaucoup de variables, les « plus proches » voisins ne sont plus proches : c’est la malédiction de la dimension.", "With many features, the “nearest” neighbors are no longer near: that is the curse of dimensionality.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, les cinq voisins à la main, et les pièges", "The idea in plain words, the formula live, the five neighbors by hand, and the pitfalls")}</summary>
          <Deeper client={client} k={k} />
        </details>
      </div>
    </>
  );
}
