import { useEffect, useMemo, useState, type JSX } from "react";
import { RebuildPlot } from "../../components/lab/autoCharts";
import { Do, Lesson, See, Step } from "../../components/fiche/Lesson";
import { Quiz, SelfCheck } from "../../components/fiche/Quiz";
import type { Layer } from "../../components/fiche/useLayer";
import { Choice, Slider } from "../../components/lab/Controls";
import { useStepper } from "../../components/lab/useStepper";
import { ALARM, ANOMALIES, AUTO_CHALLENGES, autoRun, HONEST, miss, PLANE, POINT_COUNTS } from "../../lib/challenges/autoencoder";
import { codeOf, manifold, rateExperiment, RATES, rebuildGap, rebuildOne, shapeCloud, trainAutoencoder, type RateExperiment } from "../../lib/demos/autoencoder";
import { pca, rebuildError } from "../../lib/demos/pca";
import { num, tiny } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { bottleneckReading, rateReading } from "../../lib/readings";
import { Deeper } from "./Deeper";
import { BEND_OPTIONS, BEND_QUESTION, CODE_OPTIONS, CODE_QUESTION, END, EPOCHS, EXAMPLE, firstComponent, MONTH_QUESTION, monthGap, POINTS_QUESTION, SHAPE_OPTIONS, SHAPE_QUESTION, span } from "./settings";
import { Challenged, PlaneLegend, RatesChart } from "./views";

/** A training error that small is read as zero: its last digits change from one machine to another. */
const nearZero = (v: number) => (v < 0.01 ? tr("presque nulle", "almost zero") : num(v, 3));

const challenge = (id: "memorize" | "wide") => AUTO_CHALLENGES.find((c) => c.id === id)!;

/** Shown while the yield-curve step is on the screen: it asks for the networks, which take about a second to train. */
function Wanted({ onWanted }: { onWanted: () => void }): JSX.Element {
  useEffect(onWanted, [onWanted]);
  return <p className="muted" role="status">{tr(`${RATES.seeds.length} autoencodeurs s’entraînent dans votre navigateur…`, `${RATES.seeds.length} autoencoders are training in your browser…`)}</p>;
}

/** The lesson of the autoencoder: a single number, the activation, new points, the bottleneck, the yield curve. */
export function AutoencoderLesson({ onGo }: { onGo: (layer: Layer) => void }): JSX.Element {
  const [shape, setShape] = useState<"bend" | "line">("bend");
  const [bend, setBend] = useState(true);
  const [points, setPoints] = useState(0);
  const [code, setCode] = useState(2);
  const [month, setMonth] = useState(0);
  const [wanted, setWanted] = useState(false);
  const [rates, setRates] = useState<RateExperiment | null>(null);
  const [spoken, setSpoken] = useState({ beat: false, rates: false });
  const stepper = useStepper(1, END, 600);

  // Step 1: the curve, the network with its activation, replayed epoch by epoch.
  const train = useMemo(() => shapeCloud("bend", 1, 120), []);
  const test = useMemo(() => shapeCloud("bend", 2, 200), []);
  const training = useMemo(() => trainAutoencoder(train, { ...PLANE, bend: true, keep: EPOCHS }), [train]);
  const line = useMemo(() => firstComponent(train), [train]);
  const reference = useMemo(() => rebuildError(pca(train), test, 1), [train, test]);
  const net = training.snapshots[stepper.step - 1].net;
  const epoch = training.snapshots[stepper.step - 1].epoch;
  const error = rebuildGap(net, test);

  // Step 2: the activation, on a curve or on a line.
  const shapeTrain = useMemo(() => shapeCloud(shape, 1, 120), [shape]);
  const shapeTest = useMemo(() => shapeCloud(shape, 2, 200), [shape]);
  const shapeNet = useMemo(() => trainAutoencoder(shapeTrain, { ...PLANE, bend }).net, [shapeTrain, bend]);
  const shapeError = rebuildGap(shapeNet, shapeTest);
  const shapeReference = useMemo(() => rebuildError(pca(shapeTrain), shapeTest, 1), [shapeTrain, shapeTest]);

  // Step 3: how many points to train on.
  const manyKnobs = { bend: true, points: POINT_COUNTS[points], code: 2 };
  const memo = autoRun("memorize", manyKnobs);
  const memoTrain = rebuildGap(memo.net, memo.train);
  const memoTest = rebuildGap(memo.net, memo.test);

  // Step 4: how many numbers the bottleneck keeps.
  const wideKnobs = { bend: true, points: 8, code };
  const wide = autoRun("wide", wideKnobs);
  const raised = ANOMALIES.filter((p) => miss(wide.net, p) > ALARM).length;
  const falseAlarms = wide.train.filter((p) => miss(wide.net, p) > ALARM).length;

  // About a second of training: started once the yield-curve step shows, so that the wait is announced.
  useEffect(() => {
    if (!wanted || rates) return;
    const timer = setTimeout(() => setRates(rateExperiment()), 30);
    return () => clearTimeout(timer);
  }, [wanted, rates]);
  const shown = rates?.rebuilt(month);

  // The questions are answered from the networks themselves.
  const errors = training.snapshots.map((s) => rebuildGap(s.net, test));
  const beatAt = errors.findIndex((e) => e < reference); // the first stop of the playback under PCA
  const beatEpoch = training.snapshots[beatAt].epoch;
  const beatOptions = [...new Set([5, beatEpoch, 40, PLANE.epochs])].sort((a, b) => a - b);
  const linear = useMemo(() => rebuildGap(trainAutoencoder(train, { ...PLANE, bend: false }).net, test), [train, test]);
  const linearRight = linear < reference * 0.5 ? 0 : linear <= reference * 1.2 ? 1 : 2;
  const honest = POINT_COUNTS.find((n) => {
    const run = autoRun("memorize", { bend: true, points: n, code: 2 });
    return rebuildGap(run.net, run.test) / Math.max(rebuildGap(run.net, run.train), 1e-6) <= HONEST;
  }) ?? POINT_COUNTS[POINT_COUNTS.length - 1];
  const honestRun = autoRun("memorize", { bend: true, points: honest, code: 2 });
  const honestRatio = rebuildGap(honestRun.net, honestRun.test) / rebuildGap(honestRun.net, honestRun.train);
  const first = autoRun("memorize", { bend: true, points: POINT_COUNTS[0], code: 2 });
  const countOptions = [...new Set([POINT_COUNTS[1], POINT_COUNTS[3], honest, POINT_COUNTS[POINT_COUNTS.length - 1]])].sort((a, b) => a - b);
  const wideTwo = autoRun("wide", { bend: true, points: 8, code: 2 });
  const wideOne = autoRun("wide", { bend: true, points: 8, code: 1 });
  const raisedTwo = ANOMALIES.filter((p) => miss(wideTwo.net, p) > ALARM).length;
  const raisedOne = ANOMALIES.filter((p) => miss(wideOne.net, p) > ALARM).length;
  const wrongOne = wideOne.train.filter((p) => miss(wideOne.net, p) > ALARM).length;
  const raisedOptions = [...new Set([0, 3, ANOMALIES.length, raisedTwo])].sort((a, b) => a - b);
  const sayCount = (n: number) => tr(`${n} sur ${ANOMALIES.length}`, `${n} of ${ANOMALIES.length}`);
  const outcome = rates && (rates.seeds.every((s) => s.test < rates.pca.test * 0.9) ? 0 : rates.seeds.every((s) => s.test <= rates.pca.test * 1.1) ? 1 : 2);

  const sayCode = (n: number) => (n === 1 ? tr("1 nombre", "1 number") : tr(`${n} nombres`, `${n} numbers`));

  const stage = (active: number) => {
    if (active === 0) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("époque", "epoch")} <b>{epoch}</b></span>
            <span>{tr("erreur, nouveaux points", "error, new points")} <b>{num(error, 3)}</b></span>
            <span>{tr("PCA, 1 composante", "PCA, 1 component")} <b>{num(reference, 3)}</b></span>
          </div>
          <div className="panel">
            <RebuildPlot points={train} rebuilt={train.map((p) => rebuildOne(net, p))} path={manifold(net, train, 120)} line={line} />
            <PlaneLegend />
          </div>
          <p className="muted small-text">{tr(`Le réseau : 2 entrées, ${PLANE.hidden} neurones, ${PLANE.code} nombre au centre (le goulot), ${PLANE.hidden} neurones, 2 sorties. Une époque est un passage sur les ${train.length} points d’entraînement.`, `The network: 2 inputs, ${PLANE.hidden} neurons, ${PLANE.code} number in the middle (the bottleneck), ${PLANE.hidden} neurons, 2 outputs. An epoch is one pass over the ${train.length} training points.`)}</p>
        </>
      );
    }
    if (active === 1) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("activation", "activation")} <b>{bend ? "tanh" : tr("aucune", "none")}</b></span>
            <span>{tr("erreur, nouveaux points", "error, new points")} <b>{num(shapeError, 3)}</b></span>
            <span>{tr("PCA, 1 composante", "PCA, 1 component")} <b>{num(shapeReference, 3)}</b></span>
          </div>
          <div className="panel">
            <RebuildPlot points={shapeTrain} rebuilt={shapeTrain.map((p) => rebuildOne(shapeNet, p))} path={manifold(shapeNet, shapeTrain, 120)} line={firstComponent(shapeTrain)} />
            <PlaneLegend />
          </div>
        </>
      );
    }
    if (active === 2) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("points d’entraînement", "training points")} <b>{POINT_COUNTS[points]}</b></span>
            <span>{tr("erreur, entraînement", "error, training")} <b>{tiny(memoTrain)}</b></span>
            <span>{tr("erreur, nouveaux points", "error, new points")} <b>{num(memoTest, 3)}</b></span>
          </div>
          <div className="panel"><Challenged challenge={challenge("memorize")} knobs={manyKnobs} /></div>
        </>
      );
    }
    if (active === 3) {
      return (
        <>
          <div className="lesson-readout">
            <span>{tr("nombres gardés", "numbers kept")} <b>{code}</b></span>
            <span>{tr("anomalies repérées", "anomalies spotted")} <b>{sayCount(raised)}</b></span>
            <span>{tr("fausses alertes", "false alarms")} <b>{tr(`${falseAlarms} sur ${wide.train.length}`, `${falseAlarms} of ${wide.train.length}`)}</b></span>
          </div>
          <div className="panel"><Challenged challenge={challenge("wide")} knobs={wideKnobs} /></div>
        </>
      );
    }
    return (
      <>
        {rates && shown ? (
          <>
            <div className="lesson-readout">
              <span>{tr("PCA, nouveaux mois", "PCA, new months")} <b>{num(rates.pca.test, 2)} {tr("pb", "bp")}</b></span>
              <span>{tr("autoencodeur, nouveaux mois", "autoencoder, new months")} <b>{span(rates.seeds.map((s) => s.test))} {tr("pb", "bp")}</b></span>
              <span>{tr("écart sur ce mois, autoencodeur", "gap on this month, autoencoder")} <b>{monthGap(shown.real, shown.autoencoder)}</b></span>
              <span>{tr("écart sur ce mois, PCA", "gap on this month, PCA")} <b>{monthGap(shown.real, shown.pca)}</b></span>
            </div>
            <div className="panel"><RatesChart shown={shown} /></div>
          </>
        ) : (
          <Wanted onWanted={() => setWanted(true)} />
        )}
      </>
    );
  };

  return (
    <>
      <Lesson stage={stage}>
        <Step title={tr("Résumer en un seul nombre", "Sum up in a single number")}
          keep={spoken.beat ? tr("un autoencodeur est un réseau dont la cible est sa propre entrée : un encodeur résume, un décodeur reconstruit, et l’entraînement réduit l’erreur de reconstruction, sans étiquettes.", "an autoencoder is a network whose target is its own input: an encoder sums up, a decoder rebuilds, and training reduces the reconstruction error, without labels.") : undefined}>
          <p>{tr("Des points qui suivent une parabole, décrits par deux nombres chacun. Le réseau doit les résumer en un seul (le goulot), puis les reconstruire. En pointillés, ce que fait la PCA, qui ne garde qu’une droite. Au départ le réseau ne sait rien : rejouez l’entraînement.", "Points that follow a parabola, each described by two numbers. The network must sum them up in a single one (the bottleneck), then rebuild them. Dashed, what PCA does, which keeps only a straight line. At the start the network knows nothing: replay the training.")}</p>
          <Quiz question={tr("À partir de quelle époque l’erreur sur de nouveaux points passe-t-elle sous celle de la PCA ?", "From which epoch does the error on new points drop below PCA’s?")}
            options={beatOptions.map((e) => tr(`l’époque ${e}`, `epoch ${e}`))}
            right={beatOptions.indexOf(beatEpoch)}
            onAnswer={() => { setSpoken((s) => ({ ...s, beat: true })); stepper.go(beatAt + 1); }}
            why={tr(`Dès l’époque ${beatEpoch} : ${num(errors[beatAt], 3)}, contre ${num(reference, 3)} pour la PCA ${beatAt > 0 ? `(à l’époque ${training.snapshots[beatAt - 1].epoch}, ${num(errors[beatAt - 1], 3)} : pas encore)` : ""}. À la fin de l’entraînement, ${num(errors[errors.length - 1], 3)} : le résumé s’est courbé le long des points.`,
              `From epoch ${beatEpoch}: ${num(errors[beatAt], 3)}, against ${num(reference, 3)} for PCA ${beatAt > 0 ? `(at epoch ${training.snapshots[beatAt - 1].epoch}, ${num(errors[beatAt - 1], 3)}: not yet)` : ""}. At the end of training, ${num(errors[errors.length - 1], 3)}: the summary has bent along the points.`)} />
          <Do>
            <div className="row">
              <button type="button" className="btn primary" disabled={stepper.step >= END} onClick={() => stepper.go(stepper.step + 1)}>{tr("Étape suivante", "Next step")}</button>
              <button type="button" className="btn" onClick={stepper.toggle}>{stepper.running ? tr("Pause", "Pause") : tr("Lecture", "Play")}</button>
              <button type="button" className="btn" onClick={() => stepper.go(1)}>{tr("Réinitialiser", "Reset")}</button>
            </div>
          </Do>
          <See>{bottleneckReading(error, reference)}</See>
        </Step>

        <Step title={tr("L’activation courbe le résumé", "The activation bends the summary")}
          keep={tr("sans fonction d’activation, un autoencodeur retombe sur la PCA ; c’est l’activation (tanh) qui lui permet de suivre une courbe.", "without an activation function, an autoencoder falls back on PCA; it is the activation (tanh) that lets it follow a curve.")}>
          <p>{tr("Une fonction d’activation est ce qui permet au réseau de se courber. Sans elle, chaque couche est un calcul linéaire, et enchaîner des calculs linéaires reste linéaire.", "An activation function is what lets the network bend. Without it, each layer is a linear calculation, and chaining linear calculations is still linear.")}</p>
          <Quiz question={tr("Sur ces points en parabole, un réseau sans activation reconstruit de nouveaux points avec une erreur…", "On these points along a parabola, a network without an activation rebuilds new points with an error…")}
            options={[tr("moitié moindre que celle de la PCA", "half that of PCA"), tr("à peu près celle de la PCA", "about that of PCA"), tr("bien pire que celle de la PCA", "far worse than that of PCA")]}
            right={linearRight}
            onAnswer={() => { setShape("bend"); setBend(false); }}
            why={tr(`Sans activation : ${num(linear, 3)}, contre ${num(reference, 3)} pour la PCA ; avec tanh : ${num(errors[errors.length - 1], 3)}. Tout le réseau est linéaire : le mieux qu’il trouve est la droite de la PCA.`,
              `Without an activation: ${num(linear, 3)}, against ${num(reference, 3)} for PCA; with tanh: ${num(errors[errors.length - 1], 3)}. The whole network is linear: the best it can find is PCA’s line.`)} />
          <Do>
            <Choice question={SHAPE_QUESTION} value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
            <Choice question={BEND_QUESTION} value={bend} options={BEND_OPTIONS} onChange={setBend} />
          </Do>
          <See>{bottleneckReading(shapeError, shapeReference)}</See>
        </Step>

        <Step title={tr("Se juger sur de nouveaux points", "Judge on new points")}
          keep={tr("l’erreur d’entraînement seule ment : jugez toujours l’autoencodeur sur des points qu’il n’a jamais vus.", "the training error alone lies: always judge the autoencoder on points it has never seen.")}>
          <p>{tr("Avec peu de points et un réseau souple, l’erreur d’entraînement tombe presque à zéro sans que le réseau ait rien compris. Les points affichés ici sont nouveaux : ceux que le réseau n’a jamais vus.", "With few points and a flexible network, the training error drops almost to zero without the network having understood anything. The points shown here are new: the ones the network has never seen.")}</p>
          <Quiz question={tr(`Combien de points d’entraînement faut-il à peu près pour que l’erreur sur de nouveaux points ne dépasse plus ${num(HONEST, 1)} fois l’erreur d’entraînement ?`, `About how many training points does it take for the error on new points to stop exceeding ${num(HONEST, 1)} times the training error?`)}
            options={countOptions.map(String)}
            right={countOptions.indexOf(honest)}
            onAnswer={() => setPoints(POINT_COUNTS.indexOf(honest))}
            why={tr(`Avec ${POINT_COUNTS[0]} points, l’erreur d’entraînement est ${nearZero(rebuildGap(first.net, first.train))} et celle sur de nouveaux points ${num(rebuildGap(first.net, first.test), 3)}. Il faut ${honest} points pour que le rapport tombe à ${num(honestRatio, 1)} fois.`,
              `With ${POINT_COUNTS[0]} points, the training error is ${nearZero(rebuildGap(first.net, first.train))} and the error on new points ${num(rebuildGap(first.net, first.test), 3)}. It takes ${honest} points for the ratio to fall to ${num(honestRatio, 1)} times.`)} />
          <Do>
            <Slider question={POINTS_QUESTION} value={points} output={String(POINT_COUNTS[points])} min={0} max={POINT_COUNTS.length - 1}
              ends={tr(["peu", "beaucoup"], ["few", "many"])} onChange={setPoints} />
          </Do>
          <See>{tr(`Avec ${POINT_COUNTS[points]} points, l’erreur est ${tiny(memoTrain)} sur l’entraînement et ${num(memoTest, 3)} sur de nouveaux points.`, `With ${POINT_COUNTS[points]} points, the error is ${tiny(memoTrain)} on the training set and ${num(memoTest, 3)} on new points.`)}</See>
        </Step>

        <Step title={tr("Un goulot étroit repère l’anormal", "A narrow bottleneck spots the abnormal")}
          keep={tr("un goulot aussi large que les données laisse tout recopier ; étroit, il ne sait reconstruire que ce qui ressemble aux données, et l’erreur de reconstruction signale le reste.", "a bottleneck as wide as the data lets everything be copied; narrow, it can only rebuild what looks like the data, and the reconstruction error flags the rest.")}>
          <p>{tr(`Six points ne suivent pas la parabole. Un point que le réseau reconstruit à plus de ${num(ALARM, 2)} de lui-même déclenche l’alerte. Détecter des anomalies ainsi va au-delà du cours.`, `Six points do not follow the parabola. A point the network rebuilds more than ${num(ALARM, 2)} away from itself sets off the alarm. Detecting anomalies this way goes beyond the course.`)}</p>
          <Quiz question={tr(`Avec un goulot de 2 nombres, pour des points qui en ont 2, combien des ${ANOMALIES.length} points anormaux déclenchent l’alerte ?`, `With a bottleneck of 2 numbers, for points that have 2, how many of the ${ANOMALIES.length} abnormal points set off the alarm?`)}
            options={raisedOptions.map(sayCount)}
            right={raisedOptions.indexOf(raisedTwo)}
            onAnswer={() => setCode(1)}
            why={tr(`${sayCount(raisedTwo)} : le réseau recopie tout, anomalies comprises. Avec 1 seul nombre, ${sayCount(raisedOne)} déclenchent l’alerte, avec ${wrongOne} fausse alerte sur ${wideOne.train.length} points normaux.`,
              `${sayCount(raisedTwo)}: the network copies everything, anomalies included. With just 1 number, ${sayCount(raisedOne)} set off the alarm, with ${wrongOne} false alarms on ${wideOne.train.length} normal points.`)} />
          <Do>
            <Choice question={CODE_QUESTION} value={code} options={CODE_OPTIONS} onChange={setCode} />
          </Do>
          <See>{tr(`Avec ${sayCode(code)}, ${sayCount(raised)} points anormaux déclenchent l’alerte, et ${falseAlarms} point normal sur ${wide.train.length}.`, `With ${sayCode(code)}, ${sayCount(raised)} abnormal points set off the alarm, and ${falseAlarms} normal point out of ${wide.train.length}.`)}</See>
        </Step>

        <Step title={tr("Sur la courbe des taux, la PCA suffit", "On the yield curve, PCA is enough")}
          keep={spoken.rates ? tr("quand les données bougent presque linéairement, la PCA suffit : l’autoencodeur gagne sur l’entraînement et perd sur de nouveaux mois.", "when the data move almost linearly, PCA is enough: the autoencoder wins on the training and loses on new months.") : undefined}>
          <p>{tr(`30 variations de taux résumées en ${RATES.code} nombres, par la PCA et par ${RATES.seeds.length} autoencodeurs qui partent de poids différents. Les taux sont simulés : trois mouvements communs additionnés linéairement, plus un bruit.`, `30 yield changes summed up in ${RATES.code} numbers, by PCA and by ${RATES.seeds.length} autoencoders starting from different weights. The rates are simulated: three common movements added linearly, plus noise.`)}</p>
          {rates && outcome !== null ? (
            <Quiz question={tr("Sur de nouveaux mois, que ni la PCA ni les autoencodeurs n’ont vus, que font les autoencodeurs ?", "On new months, which neither PCA nor the autoencoders have seen, what do the autoencoders do?")}
              options={[tr("mieux que la PCA, nettement", "clearly better than PCA"), tr("à peu près comme la PCA", "about like PCA"), tr("moins bien que la PCA", "worse than PCA")]}
              right={outcome}
              onAnswer={() => setSpoken((s) => ({ ...s, rates: true }))}
              why={tr(`Sur l’entraînement, ils font ${span(rates.seeds.map((s) => s.train))} pb, contre ${num(rates.pca.train, 2)} pour la PCA ; sur de nouveaux mois, ${span(rates.seeds.map((s) => s.test))} pb contre ${num(rates.pca.test, 2)}. Le réseau a appris un peu de bruit des mois d’entraînement.`,
                `On the training months, they get ${span(rates.seeds.map((s) => s.train))} bp, against ${num(rates.pca.train, 2)} for PCA; on new months, ${span(rates.seeds.map((s) => s.test))} bp against ${num(rates.pca.test, 2)}. The network has learned some of the training months’ noise.`)} />
          ) : (
            <p className="muted" role="status">{tr("Le calcul démarre quand cette étape est à l’écran.", "The calculation starts when this step is on the screen.")}</p>
          )}
          {rates && (
            <>
              <Do>
                <Slider question={MONTH_QUESTION} value={month} output={tr(`mois ${month + 1}`, `month ${month + 1}`)} min={0} max={RATES.months - 1}
                  ends={tr(["le premier", "le dernier"], ["the first", "the last"])} onChange={setMonth} />
              </Do>
              <See>{rateReading(rates.pca, rates.seeds)}</See>
            </>
          )}
        </Step>

        <Step title={tr("Et si on casse les réglages ?", "And if you break the settings?")}>
          <p>{tr("L’atelier laisse rejouer l’entraînement, retirer l’activation et regarder la courbe des taux, et les défis cassent le réseau : aucune activation, trop peu de points, un goulot trop large.", "The workshop lets you replay the training, remove the activation and look at the yield curve, and the challenges break the network: no activation, too few points, a bottleneck too wide.")}</p>
          <div className="row-actions"><button type="button" className="btn primary" onClick={() => onGo("atelier")}>{tr("Ouvrir l’atelier", "Open the workshop")}</button></div>
        </Step>
      </Lesson>

      <SelfCheck items={[
        {
          question: tr("Quelle est la cible d’un autoencodeur ?", "What is an autoencoder’s target?"),
          options: [tr("sa propre entrée", "its own input"), tr("une étiquette donnée à l’avance", "a label given in advance")], right: 0,
          why: tr("Il n’y a pas d’étiquettes : le réseau reconstruit ce qu’on lui donne, après l’avoir résumé en quelques nombres.", "There are no labels: the network rebuilds what it is given, after summing it up in a few numbers."),
        },
        {
          question: tr("Sans fonction d’activation, un autoencodeur à un nombre au centre fait…", "Without an activation function, an autoencoder with one number in the middle does…"),
          options: [tr("comme la PCA", "like PCA"), tr("mieux que la PCA", "better than PCA"), tr("moins bien que la PCA", "worse than PCA")], right: 0,
          why: tr("Tout le réseau est linéaire : il retrouve les mêmes dimensions que la PCA, et sur une courbe il en reste à une droite.", "The whole network is linear: it finds the same dimensions as PCA, and on a curve it stays with a straight line."),
        },
        {
          question: tr("L’erreur d’entraînement est presque nulle. Le réseau a-t-il compris les données ?", "The training error is almost zero. Has the network understood the data?"),
          options: [tr("on ne sait pas : il faut regarder de nouveaux points", "we cannot tell: new points must be looked at"), tr("oui, c’est le but de l’entraînement", "yes, that is the aim of training")], right: 0,
          why: tr("Avec peu de points, un réseau peut les apprendre par cœur : l’erreur sur de nouveaux points dit s’il a compris.", "With few points, a network can learn them by heart: the error on new points tells whether it has understood."),
        },
      ]} />

      <div className="lesson-after">
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("Un autoencodeur est un réseau dont la cible est sa propre entrée : un encodeur résume en quelques nombres (le goulot), un décodeur reconstruit, sans étiquettes.", "An autoencoder is a network whose target is its own input: an encoder sums up in a few numbers (the bottleneck), a decoder rebuilds, without labels.")}</li>
          <li>{tr("Sans activation, il retrouve la PCA ; avec une activation, il peut se courber le long des données.", "Without an activation, it finds PCA again; with one, it can bend along the data.")}</li>
          <li>{tr("Il se juge sur des points nouveaux, et un goulot étroit est ce qui l’oblige à résumer.", "It is judged on new points, and a narrow bottleneck is what forces it to sum up.")}</li>
          <li>{tr("Quand les données bougent presque linéairement, comme la courbe des taux, la PCA suffit.", "When the data move almost linearly, like the yield curve, PCA is enough.")}</li>
        </ul>
        <h2>{tr("Pour aller plus loin", "Going further")}</h2>
        <details className="more">
          <summary>{tr("L’idée en mots simples, la formule en direct, le calcul à la main, la courbe du cours et les pièges", "The idea in plain words, the formula live, the calculation by hand, the course’s table and the pitfalls")}</summary>
          <Deeper code={codeOf(net, EXAMPLE)[0]} rebuilt={rebuildOne(net, EXAMPLE)} />
        </details>
      </div>
    </>
  );
}
