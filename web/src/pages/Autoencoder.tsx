import { useEffect, useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { RatePlot, RebuildPlot, type Line } from "../components/lab/autoCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { ALARM, ANOMALIES, AUTO_CHALLENGES, autoRun, miss, PLANE, POINT_COUNTS, type AutoChallenge, type AutoKnobs } from "../lib/challenges/autoencoder";
import { codeOf, manifold, rateExperiment, RATES, rebuildGap, rebuildOne, shapeCloud, trainAutoencoder, type Autoencoder as Net, type RateExperiment, type Shape } from "../lib/demos/autoencoder";
import { pca, rebuildError } from "../lib/demos/pca";
import { num } from "../lib/format";
import { bottleneckReading, rateReading } from "../lib/readings";
import { tr } from "../lib/i18n";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "plane", name: tr("Un seul nombre", "A single number") }, { id: "rates", name: tr("La courbe des taux", "The yield curve") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  plane: tr("Le réseau doit résumer chaque point en un seul nombre, puis le reconstruire. Rejouez l’entraînement, puis retirez l’activation.", "The network must sum up each point in a single number, then rebuild it. Replay the training, then remove the activation."),
  rates: tr("30 variations de taux résumées en 3 nombres, par la PCA et par un autoencodeur. Regardez des mois que ni l’une ni l’autre n’ont vus.", "30 yield changes summed up in 3 numbers, by PCA and by an autoencoder. Look at months that neither has seen."),
};
/** The epochs the playback stops at. */
const EPOCHS = [0, 5, 10, 20, 40, 80, 150, PLANE.epochs];
const END = EPOCHS.length;
/** The point the course sheet rebuilds by hand. */
const EXAMPLE = [0.6, 0.05];

const span = (values: number[]) => `${num(Math.min(...values), 2)} ${tr("à", "to")} ${num(Math.max(...values), 2)}`;
const pair = (p: number[]) => tr(`(${num(p[0], 2)} ; ${num(p[1], 2)})`, `(${num(p[0], 2)}, ${num(p[1], 2)})`);

function firstComponent(points: number[][]): Line {
  const model = pca(points);
  return { through: model.mean, along: model.vectors[0] };
}

function PlaneLegend({ path = true, line = true, odd = false }: { path?: boolean; line?: boolean; odd?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: SKY }} /><b>{tr("les points", "the points")}</b></span>
      <span><i style={{ background: CORAL }} /><b>{path ? tr("tout ce que le réseau sait reconstruire", "everything the network can rebuild") : tr("les points reconstruits", "the rebuilt points")}</b></span>
      {line && <span><i style={{ background: MINT }} /><b>{tr("PCA à une composante (pointillés)", "one-component PCA (dashed)")}</b></span>}
      {odd && <span><i style={{ background: AMBER }} /><b>{tr("points anormaux ; un cercle : alerte", "abnormal points; a circle: alarm")}</b></span>}
      <span><i style={{ background: TEXT }} /><b>{tr("un trait relie un point à sa reconstruction", "a line ties a point to its reconstruction")}</b></span>
    </div>
  );
}

/** The chart of a challenge: its training points, or new ones, and what its network makes of them. */
function Challenged({ challenge, knobs }: { challenge: AutoChallenge; knobs: AutoKnobs }): JSX.Element {
  const run = autoRun(challenge.id, knobs);
  const narrow = challenge.id !== "wide" || knobs.code === 1;
  const odd = challenge.id === "wide" ? ANOMALIES.map((point) => ({ point, rebuilt: rebuildOne(run.net, point), alarm: miss(run.net, point) > ALARM })) : [];
  // With too few points, the failure shows on new ones.
  const shown = challenge.id === "memorize" ? run.test.slice(0, 80) : run.train;
  return (
    <>
      <RebuildPlot points={shown} rebuilt={shown.map((p) => rebuildOne(run.net, p))} odd={odd}
        path={narrow ? manifold(run.net, run.train, 120) : null} line={challenge.id === "straight" ? firstComponent(run.train) : null} />
      <PlaneLegend path={narrow} line={challenge.id === "straight"} odd={challenge.id === "wide"} />
      {challenge.id === "memorize" && (
        <p className="muted small-text">{tr(`Les points affichés sont nouveaux : le réseau ne s’est entraîné que sur ${knobs.points} autres.`, `The points shown are new: the network trained on only ${knobs.points} others.`)}</p>
      )}
    </>
  );
}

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
  // Each month gets its own scale, in round steps: on the scale of the wildest month, most would look flat.
  const reach = shown ? Math.max(1, Math.ceil(Math.max(...Object.values(shown).flat().map(Math.abs)) / 10)) * 10 : 10;
  const gap = (version: number[]) => `${num(shown!.real.reduce((t, v, j) => t + Math.abs(v - version[j]), 0) / shown!.real.length, 2)} ${tr("pb", "bp")}`;

  const reset = () => {
    stepper.go(1);
  };

  const example = rebuildOne(net, EXAMPLE);
  const code = codeOf(net, EXAMPLE)[0];
  const gaps = EXAMPLE.map((v, j) => Math.abs(v - example[j]));

  return (
    <ThreeMoments to="/autoencodeur" title={tr("Autoencodeur", "Autoencoder")}
      lead={tr("Un réseau de neurones dont la cible est sa propre entrée : il doit résumer chaque observation en quelques nombres, puis la reconstruire. Comparez-le à la PCA.", "A neural network whose target is its own input: it must sum up each observation in a few numbers, then rebuild it. Compare it with PCA.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]}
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
                [tr("Écart sur ce mois, autoencodeur", "Gap on this month, autoencoder"), gap(shown.autoencoder)],
                [tr("Écart sur ce mois, PCA", "Gap on this month, PCA"), gap(shown.pca)],
              ]} />
          ) : (
            <p className="muted" role="status">{tr(`${RATES.seeds.length} autoencodeurs s’entraînent dans votre navigateur…`, `${RATES.seeds.length} autoencoders are training in your browser…`)}</p>
          )}
          controls={part === "plane" ? (
            <>
              <Choice question={tr("Quelle forme ont les points ?", "What shape do the points have?")} value={shape} options={[["bend", tr("une courbe", "a curve")], ["line", tr("une droite", "a straight line")]]} onChange={(next) => { setShape(next); stepper.end(); }} />
              <Choice question={tr("Avec une fonction d’activation ?", "With an activation function?")} value={bend} options={[[true, tr("oui, tanh", "yes, tanh")], [false, tr("non : tout est linéaire", "no: everything is linear")]]} onChange={(next) => { setBend(next); stepper.end(); }} />
            </>
          ) : (
            <Slider question={tr("Quel mois, parmi ceux que le réseau n’a jamais vus ?", "Which month, among those the network has never seen?")} value={month} output={tr(`mois ${month + 1}`, `month ${month + 1}`)} min={0} max={RATES.months - 1}
              ends={tr(["le premier", "le dernier"], ["the first", "the last"])} onChange={setMonth} />
          )}>
          {part === "plane" ? (
            <>
              <RebuildPlot points={train} rebuilt={train.map((p) => rebuildOne(net, p))} path={manifold(net, train, 120)} line={line} />
              <PlaneLegend />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)}
                onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
                label={tr(`époque ${epoch} sur ${PLANE.epochs}`, `epoch ${epoch} of ${PLANE.epochs}`)} />
              <p className="muted small-text">{tr(`Le réseau : 2 entrées, ${PLANE.hidden} neurones, ${PLANE.code} nombre au centre (le goulot), ${PLANE.hidden} neurones, 2 sorties. Une époque est un passage sur les ${train.length} points d’entraînement.`, `The network: 2 inputs, ${PLANE.hidden} neurons, ${PLANE.code} number in the middle (the bottleneck), ${PLANE.hidden} neurons, 2 outputs. An epoch is one pass over the ${train.length} training points.`)}</p>
            </>
          ) : rates && shown ? (
            <>
              <RatePlot real={shown.real} pca={shown.pca} autoencoder={shown.autoencoder} reach={reach} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>{tr("le mois observé", "the observed month")}</b></span>
                <span><i style={{ background: CORAL }} /><b>{tr(`reconstruit par un autoencodeur (${RATES.code} nombres)`, `rebuilt by an autoencoder (${RATES.code} numbers)`)}</b></span>
                <span><i style={{ background: MINT }} /><b>{tr(`reconstruit par la PCA (${RATES.code} composantes)`, `rebuilt by PCA (${RATES.code} components)`)}</b></span>
              </div>
              <p className="muted small-text">{tr(`Taux simulés : trois mouvements communs additionnés linéairement, plus un bruit, ce qui convient à la PCA. ${RATES.months} mois pour l’entraînement, ${RATES.months} autres pour le test. ${RATES.seeds.length} autoencodeurs partent de poids différents ; la courbe montre le premier. L’échelle s’ajuste à chaque mois.`, `Simulated rates: three common movements added linearly, plus noise, which suits PCA. ${RATES.months} months for training, ${RATES.months} others for testing. ${RATES.seeds.length} autoencoders start from different weights; the curve shows the first. The scale adjusts to each month.`)}</p>
            </>
          ) : (
            <p className="muted">{tr("Entraînement en cours…", "Training in progress…")}</p>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={AUTO_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("bend") && (
                <Choice question={tr("Avec une fonction d’activation ?", "With an activation function?")} value={knobs.bend}
                  options={[[true, tr("oui, tanh", "yes, tanh")], [false, tr("non : tout est linéaire", "no: everything is linear")]]} onChange={(next) => set({ bend: next })} />
              )}
              {challenge.offers.includes("points") && (
                <Slider question={tr("Avec combien de points entraîner le réseau ?", "With how many points to train the network?")} value={POINT_COUNTS.indexOf(knobs.points)} output={String(knobs.points)} min={0} max={POINT_COUNTS.length - 1}
                  ends={tr(["peu", "beaucoup"], ["few", "many"])} onChange={(index) => set({ points: POINT_COUNTS[index] })} />
              )}
              {challenge.offers.includes("code") && (
                <>
                  <Choice question={tr("Combien de nombres le goulot garde-t-il ?", "How many numbers does the bottleneck keep?")} value={knobs.code} options={[[2, tr("2 nombres", "2 numbers")], [1, tr("1 seul", "just 1")]]} onChange={(next) => set({ code: next })} />
                  <p className="muted small-text">{tr("Détecter des anomalies ainsi va au-delà du cours : on signale un point que le réseau reconstruit mal.", "Detecting anomalies this way goes beyond the course: you flag a point the network rebuilds badly.")}</p>
                </>
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Un autoencodeur est un réseau dont la cible est sa propre entrée : un encodeur résume l’observation en quelques nombres (le goulot), un décodeur la reconstruit.",
            "L’entraînement minimise l’erreur de reconstruction. Il n’y a pas d’étiquettes : c’est une méthode non supervisée.",
            "Sans fonction d’activation, il retrouve les mêmes dimensions que la PCA. Avec elle, il peut se courber.",
            "Il se juge sur des observations nouvelles. Quand les données varient presque linéairement, la PCA suffit.",
          ], [
            "An autoencoder is a network whose target is its own input: an encoder sums up the observation in a few numbers (the bottleneck), a decoder rebuilds it.",
            "Training minimizes the reconstruction error. There are no labels: it is an unsupervised method.",
            "Without an activation function, it finds the same dimensions as PCA. With one, it can bend.",
            "It is judged on new observations. When the data vary almost linearly, PCA is enough.",
          ])}
          source={<>{tr("Source : Introduction to Machine Learning, séance 6, partie E. Points et taux simulés, ce ne sont pas les données du cours. Réseaux entraînés en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 6, part E. Simulated points and rates, not the course’s data. Networks trained in JavaScript in your browser.")}{" "}
            <Link to="/pca">{tr("Voir aussi la PCA", "See also PCA")}</Link></>}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Imaginez que vous deviez décrire chaque point par un seul nombre, assez bien pour qu’on puisse le replacer. Le réseau apprend les deux à la fois : comment résumer (l’encodeur) et comment reconstruire (le décodeur).", "Imagine you had to describe each point with a single number, well enough that someone could put it back. The network learns both at once: how to sum up (the encoder) and how to rebuild (the decoder).")}</p>
            <p>{tr("Parce que le goulot est étroit, il ne peut pas tout recopier : il doit trouver ce qui varie vraiment. Avec des calculs linéaires, ce qu’il trouve de mieux est la direction de la PCA. Avec une activation comme tanh, ce « résumé » peut suivre une courbe.", "Because the bottleneck is narrow, it cannot copy everything: it has to find what really varies. With linear calculations, the best it can find is the PCA direction. With an activation like tanh, this “summary” can follow a curve.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>{tr("z = encodeur(x)", "z = encoder(x)")}</>} name={tr("le nombre gardé pour le point d’exemple", "the number kept for the example point")} value={num(code, 3)} color={SKY} />
              <span>,</span>
              <Term expr={<>{tr("x̂ = décodeur(z)", "x̂ = decoder(z)")}</>} name={tr("le point reconstruit", "the rebuilt point")} value={pair(example)} color={CORAL} />
              <span>,</span>
              <Term expr={<>min Σ ‖x − x̂‖²</>} name={tr("ce que l’entraînement réduit", "what training reduces")} value={tr("sur tous les points", "over all the points")} color={AMBER} />
            </div>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
            <p>{tr(<>Le point {pair(EXAMPLE)} passe dans le réseau réglé au moment « Manipuler ». Il ressort en {pair(example)} :</>, <>The point {pair(EXAMPLE)} goes through the network as set in the “Play” moment. It comes out as {pair(example)}:</>)}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Reconstruction d’un point", "Rebuilding a point")}>
                <thead><tr><td /><th scope="col">x₁</th><th scope="col">x₂</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("observé", "observed")}</th>{EXAMPLE.map((v, j) => <td key={j}>{num(v, 3)}</td>)}</tr>
                  <tr><th scope="row">{tr("reconstruit", "rebuilt")}</th>{example.map((v, j) => <td key={j}>{num(v, 3)}</td>)}</tr>
                  <tr><th scope="row">{tr("écart", "gap")}</th>{gaps.map((v, j) => <td key={j}>{num(v, 3)}</td>)}</tr>
                </tbody>
              </table>
            </div>
            <p>{tr(<>La moyenne des deux écarts vaut {num((gaps[0] + gaps[1]) / 2, 3)}. L’« erreur de reconstruction » affichée sur cette fiche est cette moyenne, calculée sur tout un ensemble de points.</>, <>The mean of the two gaps is {num((gaps[0] + gaps[1]) / 2, 3)}. The “reconstruction error” shown on this entry is that mean, computed over a whole set of points.</>)}</p>
          </section>
          <section>
            <h2>{tr("Sur la courbe des taux, dans le cours", "On the yield curve, in the course")}</h2>
            <p>{tr("Le cours résume les 30 variations mensuelles en 3 nombres, avec un entraînement de novembre 1985 à août 2016 et un test sur la suite (erreurs en points de base) :", "The course sums up the 30 monthly changes in 3 numbers, with training from November 1985 to August 2016 and a test on what follows (errors in basis points):")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Erreurs de reconstruction du cours", "The course’s reconstruction errors")}>
                <thead><tr><th scope="col">{tr("Méthode", "Method")}</th><th scope="col">{tr("entraînement", "training")}</th><th scope="col">test</th></tr></thead>
                <tbody>
                  <tr><th scope="row">{tr("PCA, 3 composantes", "PCA, 3 components")}</th><td>{tr("2,85", "2.85")}</td><td>{tr("2,50", "2.50")}</td></tr>
                  <tr><th scope="row">{tr("Autoencodeur, 3 départs", "Autoencoder, 3 starts")}</th><td>{tr("2,10 à 2,33", "2.10 to 2.33")}</td><td>{tr("2,59 à 2,80", "2.59 to 2.80")}</td></tr>
                </tbody>
              </table>
            </div>
            <p>{tr("Meilleur sur les années d’entraînement, moins bon sur les nouvelles : la courbe des taux bouge presque linéairement. Les autoencodeurs paient sur des images, du texte, des données fortement non linéaires.", "Better on the training years, worse on the new ones: the yield curve moves almost linearly. Autoencoders pay off on images, text, strongly nonlinear data.")}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Avec peu de points et un réseau souple, l’erreur d’entraînement tombe presque à zéro sans que le réseau ait rien compris. Et un goulot aussi large que les données laisse tout recopier : il n’y a plus de résumé.", "With few points and a flexible network, the training error drops almost to zero without the network having understood anything. And a bottleneck as wide as the data lets everything be copied: there is no summary left.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
