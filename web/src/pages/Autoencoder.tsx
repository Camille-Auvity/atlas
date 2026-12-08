import { useEffect, useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { RebuildPlot } from "../components/lab/autoCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { useStepper } from "../components/lab/useStepper";
import { untouched } from "../lib/challenge";
import { AUTO_CHALLENGES, PLANE, POINT_COUNTS } from "../lib/challenges/autoencoder";
import { manifold, rateExperiment, RATES, rebuildGap, rebuildOne, shapeCloud, trainAutoencoder, type Autoencoder as Net, type RateExperiment, type Shape } from "../lib/demos/autoencoder";
import { pca, rebuildError } from "../lib/demos/pca";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { bottleneckReading, rateReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { AutoencoderLesson } from "./autoencoder/Lesson";
import { AutoencoderMemo } from "./autoencoder/Memo";
import { BEND_OPTIONS, BEND_QUESTION, CODE_OPTIONS, CODE_QUESTION, END, EPOCHS, firstComponent, MONTH_QUESTION, monthGap, POINTS_QUESTION, SHAPE_OPTIONS, SHAPE_QUESTION, span } from "./autoencoder/settings";
import { Challenged, PlaneLegend, RatesChart } from "./autoencoder/views";

const PARTS = [{ id: "plane", name: tr("Un seul nombre", "A single number") }, { id: "rates", name: tr("La courbe des taux", "The yield curve") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  plane: tr("Le réseau doit résumer chaque point en un seul nombre, puis le reconstruire. Rejouez l’entraînement, puis retirez l’activation.", "The network must sum up each point in a single number, then rebuild it. Replay the training, then remove the activation."),
  rates: tr("30 variations de taux résumées en 3 nombres, par la PCA et par un autoencodeur. Regardez des mois que ni l’une ni l’autre n’ont vus.", "30 yield changes summed up in 3 numbers, by PCA and by an autoencoder. Look at months that neither has seen."),
};

export default function Autoencoder(): JSX.Element {
  useDocumentTitle(tr("Atlas — Autoencodeur", "Atlas — Autoencoder"));

  const [part, setPart] = useState<Part>("plane");
  const [shape, setShape] = useState<Shape>("bend");
  const [bend, setBend] = useState(true);
  const [month, setMonth] = useState(0);
  const [rates, setRates] = useState<RateExperiment | null>(null);
  const [broken, setBroken] = useState(() => untouched(AUTO_CHALLENGES));
  const stepper = useStepper(END, END, 600);

  const train = useMemo(() => shapeCloud(shape, 1, 120), [shape]);
  const test = useMemo(() => shapeCloud(shape, 2, 200), [shape]);
  const training = useMemo(() => trainAutoencoder(train, { ...PLANE, bend, keep: EPOCHS }), [train, bend]);
  const line = useMemo(() => firstComponent(train), [train]);
  const reference = useMemo(() => rebuildError(pca(train), test, 1), [train, test]);
  const net: Net = training.snapshots[stepper.step - 1].net;
  const epoch = training.snapshots[stepper.step - 1].epoch;
  const error = rebuildGap(net, test);

  // About a second of training: started after the part is on screen, so that the wait is announced.
  useEffect(() => {
    if (part !== "rates" || rates) return;
    const timer = setTimeout(() => setRates(rateExperiment()), 30);
    return () => clearTimeout(timer);
  }, [part, rates]);
  const shown = rates?.rebuilt(month);

  return (
    <FicheLayers to="/autoencodeur" title={tr("Autoencodeur", "Autoencoder")} minutes={22}
      lead={tr("Un réseau de neurones dont la cible est sa propre entrée : il doit résumer chaque observation en quelques nombres, puis la reconstruire. Comparez-le à la PCA.", "A neural network whose target is its own input: it must sum up each observation in a few numbers, then rebuild it. Compare it with PCA.")}
      goals={[
        tr("décrire un autoencodeur : un encodeur qui résume en quelques nombres, un décodeur qui reconstruit ;", "describe an autoencoder: an encoder that sums up in a few numbers, a decoder that rebuilds;"),
        tr("dire pourquoi, sans activation, il retrouve la PCA, et ce que change l’activation ;", "say why, without an activation, it finds PCA again, and what the activation changes;"),
        tr("le juger sur de nouveaux points, et savoir quand la PCA suffit.", "judge it on new points, and know when PCA is enough."),
      ]}
      needs={[{ to: "/pca", name: tr("PCA", "PCA") }]}
      lesson={(go) => <AutoencoderLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={part === "plane" ? (
            <ResultCard headline={[tr("Erreur sur de nouveaux points", "Error on new points"), num(error, 3)]} reading={bottleneckReading(error, reference)}
              figures={[
                [tr("PCA, 1 composante", "PCA, 1 component"), num(reference, 3)],
                [tr("Sur l’entraînement", "On the training set"), num(rebuildGap(net, train), 3)],
                [tr("Nombres gardés", "Numbers kept"), tr(`${PLANE.code} sur 2`, `${PLANE.code} of 2`)],
              ]} />
          ) : rates && shown ? (
            <ResultCard wide headline={[tr("Autoencodeur, nouveaux mois (pb)", "Autoencoder, new months (bp)"), span(rates.seeds.map((s) => s.test))]} reading={rateReading(rates.pca, rates.seeds)}
              figures={[
                [tr("PCA, nouveaux mois", "PCA, new months"), `${num(rates.pca.test, 2)} ${tr("pb", "bp")}`],
                [tr("Autoencodeur, entraînement", "Autoencoder, training"), `${span(rates.seeds.map((s) => s.train))} ${tr("pb", "bp")}`],
                [tr("PCA, entraînement", "PCA, training"), `${num(rates.pca.train, 2)} ${tr("pb", "bp")}`],
                [tr("Écart sur ce mois, autoencodeur", "Gap on this month, autoencoder"), monthGap(shown.real, shown.autoencoder)],
                [tr("Écart sur ce mois, PCA", "Gap on this month, PCA"), monthGap(shown.real, shown.pca)],
              ]} />
          ) : (
            <p className="muted" role="status">{tr(`${RATES.seeds.length} autoencodeurs s’entraînent dans votre navigateur…`, `${RATES.seeds.length} autoencoders are training in your browser…`)}</p>
          )}
          controls={part === "plane" ? (
            <>
              <Choice question={SHAPE_QUESTION} value={shape} options={SHAPE_OPTIONS} onChange={(next) => { setShape(next); stepper.end(); }} />
              <Choice question={BEND_QUESTION} value={bend} options={BEND_OPTIONS} onChange={(next) => { setBend(next); stepper.end(); }} />
            </>
          ) : (
            <Slider question={MONTH_QUESTION} value={month} output={tr(`mois ${month + 1}`, `month ${month + 1}`)} min={0} max={RATES.months - 1}
              ends={tr(["le premier", "le dernier"], ["the first", "the last"])} onChange={setMonth} />
          )}>
          {part === "plane" ? (
            <>
              <RebuildPlot points={train} rebuilt={train.map((p) => rebuildOne(net, p))} path={manifold(net, train, 120)} line={line} />
              <PlaneLegend />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)}
                onForward={() => stepper.go(stepper.step + 1)} onReset={() => stepper.go(1)} speed={stepper.speed} onSpeed={stepper.setSpeed}
                label={tr(`époque ${epoch} sur ${PLANE.epochs}`, `epoch ${epoch} of ${PLANE.epochs}`)} />
              <p className="muted small-text">{tr(`Le réseau : 2 entrées, ${PLANE.hidden} neurones, ${PLANE.code} nombre au centre (le goulot), ${PLANE.hidden} neurones, 2 sorties. Une époque est un passage sur les ${train.length} points d’entraînement.`, `The network: 2 inputs, ${PLANE.hidden} neurons, ${PLANE.code} number in the middle (the bottleneck), ${PLANE.hidden} neurons, 2 outputs. An epoch is one pass over the ${train.length} training points.`)}</p>
            </>
          ) : rates && shown ? (
            <>
              <RatesChart shown={shown} />
              <p className="muted small-text">{tr(`Taux simulés : trois mouvements communs additionnés linéairement, plus un bruit, ce qui convient à la PCA. ${RATES.months} mois pour l’entraînement, ${RATES.months} autres pour le test. ${RATES.seeds.length} autoencodeurs partent de poids différents ; la courbe montre le premier. L’échelle s’ajuste à chaque mois.`, `Simulated rates: three common movements added linearly, plus noise, which suits PCA. ${RATES.months} months for training, ${RATES.months} others for testing. ${RATES.seeds.length} autoencoders start from different weights; the curve shows the first. The scale adjusts to each month.`)}</p>
            </>
          ) : (
            <p className="muted">{tr("Entraînement en cours…", "Training in progress…")}</p>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={AUTO_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("bend") && <Choice question={BEND_QUESTION} value={knobs.bend} options={BEND_OPTIONS} onChange={(next) => set({ bend: next })} />}
              {challenge.offers.includes("points") && (
                <Slider question={POINTS_QUESTION} value={POINT_COUNTS.indexOf(knobs.points)} output={String(knobs.points)} min={0} max={POINT_COUNTS.length - 1}
                  ends={tr(["peu", "beaucoup"], ["few", "many"])} onChange={(index) => set({ points: POINT_COUNTS[index] })} />
              )}
              {challenge.offers.includes("code") && (
                <>
                  <Choice question={CODE_QUESTION} value={knobs.code} options={CODE_OPTIONS} onChange={(next) => set({ code: next })} />
                  <p className="muted small-text">{tr("Détecter des anomalies ainsi va au-delà du cours : on signale un point que le réseau reconstruit mal.", "Detecting anomalies this way goes beyond the course: you flag a point the network rebuilds badly.")}</p>
                </>
              )}
            </>
          )} />
      )}
      memo={() => <AutoencoderMemo />} />
  );
}
