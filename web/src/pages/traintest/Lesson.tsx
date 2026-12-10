import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { ErrorBars } from "../../components/lab/ErrorBars";
import { evaluate, everySplit } from "../../lib/challenges/foundations";
import { chronologicalSplit, makeSample, randomSplit } from "../../lib/demos/foundations";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { testReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import type { SplitMode } from "../../lib/challenges/foundations";
import { DEGREE_ENDS, DEGREE_Q, HELD_ENDS, HELD_Q, LEAK_Q, LEAKS, MODE_Q, MODES, N, NOISE, SEED, SPLITS, split } from "./settings";
import { Split } from "./views";
import { dmath } from "../../lib/dmath";

const POINTS = makeSample(SEED, N, NOISE);
const HELD = 12;
/** The degree the last steps hold fixed, so that what changes is the split and not the model. */
const STEADY = 3;
const DEGREES = Array.from({ length: 12 }, (_, i) => i + 1);

const spread = (values: number[]) => {
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return Math.sqrt(values.reduce((s, v) => s + dmath.pow(v - mean, 2), 0) / values.length);
};

/** The lesson of train / test: the error on the points learned lies, so set points aside; how many; and in what order. */
export function TrainTestLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [degree, setDegree] = useState(STEADY);
  const [leak, setLeak] = useState(false);
  const [guessed, setGuessed] = useState(false);
  const [many, setMany] = useState(2);
  const [mode, setMode] = useState<SplitMode>("random");

  const mask = useMemo(() => randomSplit(N, HELD, 1), []);
  const now = useMemo(() => evaluate(POINTS, mask, degree, leak), [mask, degree, leak]);
  const honest = useMemo(() => evaluate(POINTS, mask, degree), [mask, degree]);
  const errors = useMemo(() => everySplit(STEADY, many), [many]);
  const ordered = useMemo(() => evaluate(POINTS, split(POINTS, mode, HELD, 1), STEADY), [mode]);
  const shuffled = useMemo(() => evaluate(POINTS, randomSplit(N, HELD, 1), STEADY), []);
  const later = useMemo(() => evaluate(POINTS, chronologicalSplit(POINTS, HELD), STEADY), []);

  // What the first question asks: the test error across every degree, from the same split.
  const across = useMemo(() => DEGREES.map((d) => evaluate(POINTS, mask, d)), [mask]);
  const lowest = across.reduce((a, b) => (b.testError < a.testError ? b : a));
  const flexible = across[across.length - 1];
  const right = flexible.testError > lowest.testError ? 1 : 0;
  const lowestDegree = DEGREES[across.indexOf(lowest)];

  const high = evaluate(POINTS, mask, 12);
  const few = everySplit(STEADY, 2);
  const lots = everySplit(STEADY, 24);
  const average = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
  
  const readout = (active: number) => {
    if (active === 2) {
      return (
        <div className="lesson-readout">
          <span>{tr("la plus basse", "the lowest")} <b>{num(Math.min(...errors))}</b></span>
          <span>{tr("la plus haute", "the highest")} <b>{num(Math.max(...errors))}</b></span>
          <span>{tr("écart type", "standard deviation")} <b>{num(spread(errors))}</b></span>
        </div>
      );
    }
    if (active === 3) {
      return (
        <div className="lesson-readout">
          <span>{tr("test, au hasard", "test, at random")} <b>{num(shuffled.testError)}</b></span>
          <span>{tr("test, à la suite", "test, in sequence")} <b>{num(later.testError)}</b></span>
        </div>
      );
    }
    return (
      <div className="lesson-readout">
        <span>{tr("degré", "degree")} <b>{degree}</b></span>
        <span>{tr("erreur d’entraînement", "training error")} <b>{num(now.trainError)}</b></span>
        <span>{leak ? tr("« test » (en fait l’entraînement)", "“test” (in fact the training)") : tr("erreur test", "test error")} <b>{num(now.testError)}</b></span>
      </div>
    );
  };

  const stage = (active: number) => (
    <>
      {readout(active)}
      {active === 2
        ? (
          <>
            <p className="hint">{tr(`Une barre par découpage, avec ${many} points de test.`, `One bar per split, with ${many} test points.`)}</p>
            <ErrorBars slots={SPLITS} values={errors} current={-1} mean={average(errors)} label={tr("Erreur de test de chaque découpage", "Test error of each split")} />
          </>
        )
        : active === 3
          ? <Split points={POINTS} mask={split(POINTS, mode, HELD, 1)} f={ordered.f} time={mode === "chrono"} />
          : <Split points={POINTS} mask={mask} f={now.f} time={false} leak={leak && active === 1} />}
    </>
  );

  return (
    <>
      <Lesson stage={stage}>
        {/* The sentence to keep says how the test error behaves, so it waits until the reader has answered. */}
        <Step title={tr("Que vaut l’erreur sur les points appris ?", "What is the error on the learned points worth?")}
          keep={guessed ? tr("l’erreur d’entraînement est optimiste : le modèle a été choisi pour la rendre petite, et d’autant plus qu’il est souple.", "the training error is optimistic: the model was chosen to make it small, and all the more so the more flexible it is.") : undefined}>
          <p>{tr(`Voici ${N} points. Les ronds (${N - HELD}) servent à ajuster la courbe ; les losanges (${HELD}) sont mis de côté avant tout calcul. Plus le degré monte, plus la courbe est souple.`,
            `Here are ${N} points. The circles (${N - HELD}) are used to fit the curve; the diamonds (${HELD}) are set aside before any calculation. The higher the degree, the more flexible the curve.`)}</p>
          <Quiz question={tr("En passant du degré 1 au degré 12, l’erreur sur les ronds baisse. Et l’erreur sur les losanges ?", "Going from degree 1 to degree 12, the error on the circles goes down. And the error on the diamonds?")}
            options={[tr("Elle baisse aussi", "It goes down too"), tr("Elle baisse d’abord, puis remonte", "It goes down first, then back up"), tr("Elle ne change pas", "It does not change")]}
            right={right}
            onAnswer={() => { setGuessed(true); setDegree(12); }}
            why={tr(`Au degré ${lowestDegree}, l’erreur sur les losanges est la plus basse (${num(lowest.testError)}) ; au degré 12, elle monte à ${num(flexible.testError)} alors que l’erreur sur les ronds est de ${num(flexible.trainError)}, la plus basse de toutes.`,
              `At degree ${lowestDegree}, the error on the diamonds is lowest (${num(lowest.testError)}); at degree 12, it climbs to ${num(flexible.testError)} while the error on the circles is ${num(flexible.trainError)}, the lowest of all.`)} />
          <Do>
            <Slider question={DEGREE_Q} value={degree} min={1} max={12} ends={DEGREE_ENDS} onChange={setDegree} />
          </Do>
          <See>{tr(`Degré ${degree} : ${num(honest.trainError)} sur les ronds, ${num(honest.testError)} sur les losanges. `, `Degree ${degree}: ${num(honest.trainError)} on the circles, ${num(honest.testError)} on the diamonds. `)}{testReading(honest.gap, honest.se)}</See>
        </Step>

        <Step title={tr("Pourquoi mettre des points de côté ?", "Why set points aside?")}
          keep={tr("un point de test ne doit avoir servi à rien : ni à ajuster la courbe, ni à choisir le degré.", "a test point must have served for nothing: neither to fit the curve, nor to choose the degree.")}>
          <p>{tr("Une note ne vaut que si le modèle n’a jamais vu les points qui la fixent. Choisissez ce que l’on mesure, au degré réglé plus haut.", "A score is only worth something if the model has never seen the points that set it. Choose what is measured, at the degree set above.")}</p>
          <Do>
            <Choice question={LEAK_Q} value={leak} options={LEAKS} onChange={setLeak} />
          </Do>
          <See>{leak
            ? tr(`Mesurée sur les points d’entraînement, l’erreur vaut ${num(now.testError)} : c’est l’erreur d’entraînement elle-même. Elle dit ce que le modèle a mémorisé, pas ce qu’il fera sur du neuf.`,
              `Measured on the training points, the error is ${num(now.testError)}: it is the training error itself. It says what the model memorized, not what it will do on new data.`)
            : tr(`Mesurée sur ${honest.test.length} points mis de côté, l’erreur vaut ${num(honest.testError)}, contre ${num(honest.trainError)} à l’entraînement.`,
              `Measured on ${honest.test.length} points set aside, the error is ${num(honest.testError)}, against ${num(honest.trainError)} in training.`)}</See>
        </Step>

        <Step title={tr("Combien de points mettre de côté ?", "How many points to set aside?")}
          keep={tr("trop peu de points de test, et la note elle-même devient instable ; trop, et il reste peu de points pour apprendre.", "too few test points and the score itself becomes unstable; too many and few points are left to learn from.")}>
          <p>{tr(`Fixons le degré à ${STEADY}. On tire ${SPLITS} fois au hasard les points mis de côté : le modèle est le même, seule la note change.`, `Let us fix the degree at ${STEADY}. We draw the points set aside ${SPLITS} times at random: the model is the same, only the score changes.`)}</p>
          <Do>
            <Slider question={HELD_Q} value={many} output={`${many} / ${N}`} min={2} max={24} ends={HELD_ENDS} onChange={setMany} />
          </Do>
          <See>{tr(`Avec ${many} points de test, l’erreur va de ${num(Math.min(...errors))} à ${num(Math.max(...errors))} selon le tirage (écart type ${num(spread(errors))}), pour un modèle qui ne bouge presque pas.`,
            `With ${many} test points, the error runs from ${num(Math.min(...errors))} to ${num(Math.max(...errors))} depending on the draw (standard deviation ${num(spread(errors))}), for a model that barely moves.`)}</See>
        </Step>

        <Step title={tr("Et si les points ont un ordre dans le temps ?", "And if the points have an order in time?")}
          keep={tr("sur une série temporelle, le test vient après l’entraînement : on ne peut pas prédire le passé avec le futur.", "on a time series, the test comes after the training: you cannot predict the past with the future.")}>
          <p>{tr(`Lisez maintenant x comme le temps. Mettre ${HELD} points au hasard, c’est tester entre deux dates connues ; mettre les ${HELD} derniers, c’est prédire l’avenir, ce que le modèle devra faire.`,
            `Now read x as time. Setting ${HELD} points aside at random means testing between two known dates; setting aside the last ${HELD} means predicting the future, which is what the model will have to do.`)}</p>
          <Do>
            <Choice question={MODE_Q} value={mode} options={MODES} onChange={setMode} />
          </Do>
          <See>{mode === "random"
            ? tr(`Découpage au hasard : erreur test ${num(shuffled.testError)}. Le modèle interpole entre des dates voisines.`, `Random split: test error ${num(shuffled.testError)}. The model interpolates between neighboring dates.`)
            : tr(`Les ${HELD} derniers : erreur test ${num(later.testError)}, contre ${num(shuffled.testError)} au hasard. Prolonger la courbe est bien plus dur que la remplir.`, `The last ${HELD}: test error ${num(later.testError)}, against ${num(shuffled.testError)} at random. Extending the curve is much harder than filling it in.`)}</See>
        </Step>

        <Step title={tr("Choisir le degré, sans tricher", "Choosing the degree, without cheating")}
          keep={tr("si le test sert à choisir le degré, il devient un jeu de validation : il faut un troisième bloc, touché une seule fois, ou la validation croisée.", "if the test set is used to choose the degree, it becomes a validation set: you need a third block, touched only once, or cross-validation.")}>
          <p>{tr(<>Comparer des degrés sur le même test, c’est déjà s’en servir pour choisir : la note retenue est un peu trop belle. <Link to="/validation-croisee">La validation croisée</Link> règle ce problème. Pour essayer, déplacer des points, ou changer le découpage, passez à l’atelier.</>,
            <>Comparing degrees on the same test set is already using it to choose: the score you keep is a little too good. <Link to="/validation-croisee">Cross-validation</Link> fixes that. To try it, move points, or change the split, go to the workshop.</>)}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr(`Une courbe de degré 12 a une erreur d’entraînement de ${num(high.trainError)}. Est-ce une bonne nouvelle ?`, `A degree 12 curve has a training error of ${num(high.trainError)}. Is that good news?`),
          options: [tr("Oui, elle colle aux données", "Yes, it fits the data"), tr("Non : cela ne dit rien du neuf", "No: it says nothing about new data")], right: 1,
          why: tr(`Sur les points mis de côté, la même courbe se trompe de ${num(high.testError)}, soit ${num(high.testError / high.trainError, 0)} fois plus. Elle a appris les ronds, bruit compris.`, `On the points set aside, the same curve is off by ${num(high.testError)}, ${num(high.testError / high.trainError, 0)} times more. It learned the circles, noise included.`),
        },
        {
          question: tr("On compare dix degrés sur le même test, puis on annonce l’erreur test du meilleur. Est-ce honnête ?", "We compare ten degrees on the same test set, then announce the test error of the best one. Is that honest?"),
          options: [tr("Oui, le test est à part", "Yes, the test set is separate"), tr("Non : le test a servi à choisir", "No: the test set was used to choose")], right: 1,
          why: tr("Le test a servi à départager les degrés : la note du gagnant est un peu trop belle. Il faut un troisième bloc, touché une seule fois à la fin.", "The test set was used to pick between the degrees: the winner’s score is a little too good. You need a third block, touched only once at the end."),
        },
        {
          question: tr(`Avec 2 points de test, l’erreur va de ${num(Math.min(...few))} à ${num(Math.max(...few))} selon le tirage. Que conclure ?`, `With 2 test points, the error runs from ${num(Math.min(...few))} to ${num(Math.max(...few))} depending on the draw. What to conclude?`),
          options: [tr("Le modèle est instable", "The model is unstable"), tr("La mesure est instable", "The measurement is unstable")], right: 1,
          why: tr(`Le modèle est le même à chaque tirage. Avec 24 points de test, l’écart type tombe à ${num(spread(lots))}, contre ${num(spread(few))} avec 2 ; mais il reste alors ${N - 24} points pour apprendre, et l’erreur moyenne monte de ${num(average(few))} à ${num(average(lots))}.`,
            `The model is the same at every draw. With 24 test points, the standard deviation falls to ${num(spread(lots))}, against ${num(spread(few))} with 2; but only ${N - 24} points are left to learn from, and the mean error rises from ${num(average(few))} to ${num(average(lots))}.`),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("L’erreur d’entraînement est optimiste : le modèle a été choisi pour la rendre petite. Seule une erreur mesurée sur des points mis de côté dit ce qu’il fera sur du neuf.", "The training error is optimistic: the model was chosen to make it small. Only an error measured on points set aside says what it will do on new data.")}</li>
          <li>{tr("Un point de test ne doit avoir servi à rien : ni à ajuster, ni à choisir. Avec peu de points de test, la mesure elle-même est instable.", "A test point must have served for nothing: neither to fit nor to choose. With few test points, the measurement itself is unstable.")}</li>
          <li>{tr("Sur une série temporelle, le test vient après l’entraînement.", "On a time series, the test comes after the training.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’erreur test en formule, et le calcul refait à la main sur les points mis de côté", "The test error as a formula, and the calculation redone by hand on the points set aside")}</summary>
          <Deeper now={honest} />
        </details>
      </div>
    </>
  );
}
