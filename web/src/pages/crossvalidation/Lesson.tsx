import { useMemo, useState, type JSX } from "react";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { ErrorBars } from "../../components/lab/ErrorBars";
import { useStepper } from "../../components/lab/useStepper";
import { curveByDegree, everyMixing, FOLDS, MIXINGS, score, type FoldChoice } from "../../lib/challenges/foundations";
import { makeSample, oneStandardError } from "../../lib/demos/foundations";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { foldsReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { DEGREE_ENDS, DEGREE_Q, K_ENDS, K_Q, MODE_NAMES, MODE_Q, MODES, N, NOISE, SEED } from "./settings";
import { DegreeScores, Folding } from "./views";
import { dmath } from "../../lib/dmath";

const POINTS = makeSample(SEED, N, NOISE);
const { k: K, degree: DEGREE } = FOLDS;
const MODE_ORDER: FoldChoice[] = ["shuffled", "blocked", "expanding"];

const average = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
const spread = (values: number[]) => {
  const mean = average(values);
  const sd = Math.sqrt(average(values.map((v) => dmath.pow(v - mean, 2))));
  return sd < 1e-9 ? 0 : sd; // one fold per point leaves nothing to shuffle: the scores are equal, up to rounding
};

/** The lesson of cross-validation: each fold takes its turn, how many folds, which degree, and a series in time. */
export function CrossValidationLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [folds, setFolds] = useState(K);
  const [degree, setDegree] = useState(DEGREE);
  const [mode, setMode] = useState<FoldChoice>("shuffled");
  const [guessed, setGuessed] = useState(false);

  const shuffled = useMemo(() => score(POINTS, K, DEGREE, "shuffled", 1), []);
  const modes = useMemo(() => MODE_ORDER.map((m) => score(POINTS, K, DEGREE, m, 1)), []);
  const chosen = modes[MODE_ORDER.indexOf(mode)];
  const count = shuffled.folds.length;
  const stepper = useStepper(1, count, 1100);

  const mixings = useMemo(() => everyMixing(folds, DEGREE), [folds]);
  const byDegree = useMemo(() => curveByDegree(POINTS, K, "shuffled", 1), []);
  const choice = oneStandardError(byDegree);
  const here = byDegree[degree - 1];
  const top = byDegree[choice.best - 1];
  const limit = top.mean + (top.se || 0);
  const flattering = byDegree.reduce((a, b) => (b.training < a.training ? b : a));

  // The question asks what two folds do to the stability of the score; the answer is read from twenty shuffles, not written down.
  const two = useMemo(() => spread(everyMixing(2, DEGREE)), []);
  const five = useMemo(() => spread(everyMixing(K, DEGREE)), []);
  const right = two < five ? 0 : two < 1.5 * five ? 1 : 2;

  const current = shuffled.folds[stepper.step - 1];
  const seen = shuffled.folds.slice(0, stepper.step).flatMap((f) => (f.error === null ? [] : [f.error]));
  const running = seen.length ? average(seen) : Number.NaN;
  const errors = shuffled.errors;

  const pickMode = (next: FoldChoice) => { stepper.stop(); stepper.go(1); setMode(next); };

  const readout = (active: number) => {
    if (active === 1) {
      return (
        <div className="lesson-readout">
          <span>{tr("score le plus bas", "lowest score")} <b>{num(Math.min(...mixings))}</b></span>
          <span>{tr("le plus haut", "highest")} <b>{num(Math.max(...mixings))}</b></span>
          <span>{tr("écart type", "standard deviation")} <b>{num(spread(mixings))}</b></span>
        </div>
      );
    }
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("degré", "degree")} <b>{degree}</b></span>
          <span>{tr("validation croisée", "cross-validation")} <b>{num(here.mean)}</b></span>
          <span>{tr("entraînement", "training")} <b>{num(here.training)}</b></span>
        </div>
      );
    }
    const fold = active === 3 ? chosen.folds[stepper.step - 1] : current;
    return (
      <div className="lesson-readout">
        <span>{tr("tour", "round")} <b>{stepper.step}</b> / {count}</span>
        <span>{tr("erreur de ce bloc", "error of this fold")} <b>{fold.error === null ? "–" : num(fold.error)}</b></span>
        {active === 3
          ? <span>{tr("score", "score")} <b>{num(chosen.mean)}</b></span>
          : <span>{tr("moyenne provisoire", "running average")} <b>{Number.isNaN(running) ? "–" : num(running)}</b></span>}
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 1 && (
        <>
          <p className="hint">{tr(`Une barre par mélange : le score obtenu avec ${folds} blocs.`, `One bar per shuffle: the score obtained with ${folds} folds.`)}</p>
          <ErrorBars slots={MIXINGS} values={mixings} current={-1} mean={average(mixings)} label={tr("Score de chaque mélange des blocs", "Score of each shuffle of the folds")} />
        </>
      )}
      {active === 2 && (
        <DegreeScores byDegree={byDegree} degree={degree} onSelect={setDegree}
          hint={tr("Cliquez pour choisir un degré. Les barres verticales valent ± une erreur type.", "Click to choose a degree. The vertical bars are ± one standard error.")}
          marks={choice.best === choice.simplest
            ? [{ degree: choice.best, text: tr("minimum et règle 1 e.t.", "minimum and 1-s.e. rule") }]
            : [{ degree: choice.best, text: tr("minimum", "minimum") }, { degree: choice.simplest, text: tr("règle d'une erreur type", "one-standard-error rule") }]} />
      )}
      {active === 3 && <Folding points={POINTS} fold={chosen.folds[stepper.step - 1]} mode={mode} degree={DEGREE} timeline />}
      {(active === 0 || active >= 4) && <Folding points={POINTS} fold={current} mode="shuffled" degree={DEGREE} timeline />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Chaque bloc passe à son tour en examen", "Each fold takes its turn as the exam")}
          keep={tr("chaque bloc sert une fois d’examen à un modèle ajusté sur les autres : aucune observation n’est gaspillée.", "each fold serves once as the exam for a model fitted on the others: no observation is wasted.")}>
          <p>{tr(`Un seul jeu de validation donne une note qui dépend des points tirés. On coupe donc les ${N} points en ${K} blocs : le bloc en losanges est l’examen, le modèle apprend sur les ronds pleins. Puis un autre bloc passe.`,
            `A single validation set gives a score that depends on the points drawn. So the ${N} points are cut into ${K} folds: the fold in diamonds is the exam, the model learns on the filled circles. Then another fold takes its turn.`)}</p>
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={stepper.step >= count} onClick={() => stepper.go(stepper.step + 1)}>{tr("Tour suivant", "Next round")}</button>
              <button type="button" className="btn" onClick={stepper.toggle}>{stepper.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => { stepper.stop(); stepper.go(1); }}>{tr("Recommencer", "Start again")}</button>
            </div>
          </Do>
          <See>{tr(`Tour ${stepper.step} : ${current.valid.length} points passent l’examen ; le modèle appris sur les ${current.train.length} autres se trompe de ${current.error === null ? "–" : num(current.error)}.`,
            `Round ${stepper.step}: ${current.valid.length} points take the exam; the model learned on the other ${current.train.length} is off by ${current.error === null ? "–" : num(current.error)}.`)}
            {stepper.step >= count && tr(` Les ${count} blocs sont passés : la note est leur moyenne, ${num(shuffled.mean)}, à ± ${num(shuffled.se)} près.`, ` All ${count} folds have been through: the score is their average, ${num(shuffled.mean)}, give or take ${num(shuffled.se)}.`)}</See>
        </Step>

        {/* The sentence to keep says what few folds do to the score, so it waits until the reader has answered. */}
        <Step title={tr("En combien de blocs couper ?", "How many folds to cut into?")}
          keep={guessed ? tr("avec peu de blocs, chaque modèle apprend sur une moitié des données et la note dépend du mélange ; un bloc par point est très stable mais coûte autant de modèles que de points.", "with few folds, each model learns on half of the data and the score depends on the shuffle; one fold per point is very stable but costs as many models as there are points.") : undefined}>
          <Quiz question={tr(`On mélange les points ${MIXINGS} fois, au degré ${DEGREE}. En passant de ${K} blocs à 2, la note d’un mélange à l’autre sera…`, `We shuffle the points ${MIXINGS} times, at degree ${DEGREE}. Going from ${K} folds to 2, the score from one shuffle to the next will be…`)}
            options={[tr("plus stable", "steadier"), tr("à peu près aussi stable", "about as steady"), tr("beaucoup plus variable", "much more variable")]}
            right={right}
            onAnswer={() => { setGuessed(true); setFolds(2); }}
            why={tr(`Avec 2 blocs, l’écart type de la note vaut ${num(two)} ; avec ${K} blocs, ${num(five)}. Chaque modèle n’apprend plus que sur la moitié des points.`, `With 2 folds, the standard deviation of the score is ${num(two)}; with ${K} folds, ${num(five)}. Each model now learns on only half of the points.`)} />
          <Do>
            <Slider question={K_Q} value={folds} min={2} max={N} ends={K_ENDS} onChange={setFolds} />
          </Do>
          <See>{tr(`Avec ${folds} blocs, ${MIXINGS} mélanges donnent des notes de ${num(Math.min(...mixings))} à ${num(Math.max(...mixings))} (écart type ${num(spread(mixings))}, moyenne ${num(average(mixings))}).`,
            `With ${folds} folds, ${MIXINGS} shuffles give scores from ${num(Math.min(...mixings))} to ${num(Math.max(...mixings))} (standard deviation ${num(spread(mixings))}, mean ${num(average(mixings))}).`)}</See>
        </Step>

        <Step title={tr("Choisir le degré", "Choosing the degree")}
          keep={tr("l’erreur d’entraînement baisse toujours avec le degré ; seule la validation croisée remonte quand le modèle est trop souple.", "the training error always falls with the degree; only cross-validation climbs back when the model is too flexible.")}>
          <p>{tr(`Un score de validation croisée par degré (${K} blocs), avec ± une erreur type. La note est bruitée : on retient le plus simple dont le score est à moins d’une erreur type du meilleur.`,
            `One cross-validation score per degree (${K} folds), with ± one standard error. The score is noisy: keep the simplest one within one standard error of the best.`)}</p>
          <Do>
            <Slider question={DEGREE_Q} value={degree} min={1} max={10} ends={DEGREE_ENDS} onChange={setDegree} />
          </Do>
          <See>{tr(`Degré ${degree} : validation croisée ${num(here.mean)} ± ${num(here.se)}, entraînement ${num(here.training)}. `, `Degree ${degree}: cross-validation ${num(here.mean)} ± ${num(here.se)}, training ${num(here.training)}. `)}
            {foldsReading(degree, byDegree)}
            {tr(` Seuil : ${num(limit)} (meilleur score + une erreur type), le plus simple dessous est le degré ${choice.simplest}.`, ` Threshold: ${num(limit)} (best score + one standard error), the simplest below it is degree ${choice.simplest}.`)}</See>
        </Step>

        <Step title={tr("Et si les observations ont un ordre dans le temps ?", "And if the observations have an order in time?")}
          keep={tr("sur une série temporelle, jamais de blocs mélangés : des blocs contigus, ou une fenêtre qui grandit.", "on a time series, never shuffled folds: contiguous folds, or a growing window.")}>
          <p>{tr("Lisez maintenant x comme le temps. Des blocs mélangés laissent chaque point entouré de voisins connus ; une fenêtre qui grandit n’apprend que sur le passé, comme le modèle devra le faire.", "Now read x as time. Shuffled folds leave every point surrounded by known neighbors; a growing window learns only on the past, as the model will have to.")}</p>
          <Do>
            <Choice question={MODE_Q} value={mode} options={MODES} onChange={pickMode} />
          </Do>
          <See>{tr(`${MODE_NAMES[mode][0].toUpperCase()}${MODE_NAMES[mode].slice(1)} : score ${num(chosen.mean)} ± ${num(chosen.se)}. Pour comparaison, blocs mélangés ${num(modes[0].mean)}, fenêtre croissante ${num(modes[2].mean)}.`,
            `${MODE_NAMES[mode][0].toUpperCase()}${MODE_NAMES[mode].slice(1)}: score ${num(chosen.mean)} ± ${num(chosen.se)}. For comparison, shuffled folds ${num(modes[0].mean)}, growing window ${num(modes[2].mean)}.`)}</See>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Les ${errors.length} blocs donnent des erreurs de ${num(Math.min(...errors))} à ${num(Math.max(...errors))}. Quelle note retenir ?`, `The ${errors.length} folds give errors from ${num(Math.min(...errors))} to ${num(Math.max(...errors))}. Which score to keep?`),
          options: [tr("La plus basse, le meilleur bloc", "The lowest, the best fold"), tr("La moyenne, avec son erreur type", "The average, with its standard error")], right: 1,
          why: tr(`Un bloc ne compte que ${current.valid.length} points : seul, il est instable. La moyenne vaut ${num(shuffled.mean)} ± ${num(shuffled.se)}.`, `A fold counts only ${current.valid.length} points: on its own, it is unstable. The average is ${num(shuffled.mean)} ± ${num(shuffled.se)}.`),
        },
        {
          question: tr(`L’erreur d’entraînement la plus basse est au degré ${flattering.degree} (${num(flattering.training)}). Faut-il choisir ce degré ?`, `The lowest training error is at degree ${flattering.degree} (${num(flattering.training)}). Should you choose that degree?`),
          options: [tr("Oui, c’est le plus bas", "Yes, it is the lowest"), tr("Non : la validation croisée dit autre chose", "No: cross-validation says otherwise")], right: 1,
          why: tr(`Au degré ${flattering.degree}, la validation croisée donne ${num(byDegree[flattering.degree - 1].mean)}, contre ${num(top.mean)} au degré ${top.degree}. L’erreur d’entraînement baisse toujours avec la souplesse.`,
            `At degree ${flattering.degree}, cross-validation gives ${num(byDegree[flattering.degree - 1].mean)}, against ${num(top.mean)} at degree ${top.degree}. The training error always falls with flexibility.`),
        },
        {
          question: tr(`Sur une série, des blocs mélangés donnent ${num(modes[0].mean)} ; une fenêtre qui n’apprend que sur le passé, ${num(modes[2].mean)}. Quelle note est honnête ?`, `On a series, shuffled folds give ${num(modes[0].mean)}; a window that learns only on the past, ${num(modes[2].mean)}. Which score is honest?`),
          options: [tr("La première, la plus basse", "The first, the lowest"), tr("La seconde : le modèle ne voit pas l’avenir", "The second: the model does not see the future")], right: 1,
          why: tr("Avec des blocs mélangés, chaque point est entouré de voisins déjà vus : le modèle interpole. En vrai, il devra prolonger la série, et c’est bien plus dur.", "With shuffled folds, every point is surrounded by neighbors already seen: the model interpolates. In real life, it will have to extend the series, and that is much harder."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Chaque bloc sert une fois d’examen à un modèle ajusté sur les autres : aucune observation n’est gaspillée.", "Each fold serves once as the exam for a model fitted on the others: no observation is wasted.")}</li>
          <li>{tr("La note est la moyenne des blocs, avec une erreur type : une différence plus petite qu’elle est du bruit. Règle d’une erreur type : le modèle le plus simple dont le score reste proche du meilleur.", "The score is the average over the folds, with a standard error: a difference smaller than it is noise. One-standard-error rule: the simplest model whose score stays close to the best.")}</li>
          <li>{tr("Sur une série temporelle, jamais de blocs mélangés : des blocs contigus, ou une fenêtre qui grandit.", "On a time series, never shuffled folds: contiguous folds, or a growing window.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("Le score en formule, les blocs refaits à la main, et la règle d’une erreur type", "The score as a formula, the folds redone by hand, and the one-standard-error rule")}</summary>
          <Deeper result={shuffled} byDegree={byDegree} choice={choice} />
        </details>
      </div>
    </>
  );
}
