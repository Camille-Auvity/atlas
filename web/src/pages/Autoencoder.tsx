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
import { fr } from "../lib/format";
import { bottleneckReading, rateReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "plane", name: "Un seul nombre" }, { id: "rates", name: "La courbe des taux" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  plane: "Le réseau doit résumer chaque point en un seul nombre, puis le reconstruire. Rejouez l’entraînement, puis retirez l’activation.",
  rates: "30 variations de taux résumées en 3 nombres, par la PCA et par un autoencodeur. Regardez des mois que ni l’une ni l’autre n’ont vus.",
};
/** The epochs the playback stops at. */
const EPOCHS = [0, 5, 10, 20, 40, 80, 150, PLANE.epochs];
const END = EPOCHS.length;
/** The point the course sheet rebuilds by hand. */
const EXAMPLE = [0.6, 0.05];

const span = (values: number[]) => `${fr(Math.min(...values), 2)} à ${fr(Math.max(...values), 2)}`;
const pair = (p: number[]) => `(${fr(p[0], 2)} ; ${fr(p[1], 2)})`;

function firstComponent(points: number[][]): Line {
  const model = pca(points);
  return { through: model.mean, along: model.vectors[0] };
}

function PlaneLegend({ path = true, line = true, odd = false }: { path?: boolean; line?: boolean; odd?: boolean }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: SKY }} /><b>les points</b></span>
      <span><i style={{ background: CORAL }} /><b>{path ? "tout ce que le réseau sait reconstruire" : "les points reconstruits"}</b></span>
      {line && <span><i style={{ background: MINT }} /><b>PCA à une composante (pointillés)</b></span>}
      {odd && <span><i style={{ background: AMBER }} /><b>points anormaux ; un cercle : alerte</b></span>}
      <span><i style={{ background: TEXT }} /><b>un trait relie un point à sa reconstruction</b></span>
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
        <p className="muted small-text">Les points affichés sont nouveaux : le réseau ne s’est entraîné que sur {knobs.points} autres.</p>
      )}
    </>
  );
}

export default function Autoencoder(): JSX.Element {
  useDocumentTitle("Atlas — Autoencodeur");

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
  const gap = (version: number[]) => `${fr(shown!.real.reduce((t, v, j) => t + Math.abs(v - version[j]), 0) / shown!.real.length, 2)} pb`;

  const reset = () => {
    stepper.go(1);
  };

  const example = rebuildOne(net, EXAMPLE);
  const code = codeOf(net, EXAMPLE)[0];
  const gaps = EXAMPLE.map((v, j) => Math.abs(v - example[j]));

  return (
    <ThreeMoments to="/autoencodeur" title="Autoencodeur"
      lead="Un réseau de neurones dont la cible est sa propre entrée : il doit résumer chaque observation en quelques nombres, puis la reconstruire. Comparez-le à la PCA."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]}
          result={part === "plane" ? (
            <ResultCard headline={["Erreur sur de nouveaux points", fr(error, 3)]} reading={bottleneckReading(error, reference)}
              figures={[
                ["PCA, 1 composante", fr(reference, 3)],
                ["Sur l’entraînement", fr(rebuildGap(net, train), 3)],
                ["Nombres gardés", `${PLANE.code} sur 2`],
              ]} />
          ) : rates && shown ? (
            <ResultCard wide headline={["Autoencodeur, nouveaux mois (pb)", span(rates.seeds.map((s) => s.test))]} reading={rateReading(rates.pca, rates.seeds)}
              figures={[
                ["PCA, nouveaux mois", `${fr(rates.pca.test, 2)} pb`],
                ["Autoencodeur, entraînement", `${span(rates.seeds.map((s) => s.train))} pb`],
                ["PCA, entraînement", `${fr(rates.pca.train, 2)} pb`],
                ["Écart sur ce mois, autoencodeur", gap(shown.autoencoder)],
                ["Écart sur ce mois, PCA", gap(shown.pca)],
              ]} />
          ) : (
            <p className="muted" role="status">{RATES.seeds.length} autoencodeurs s’entraînent dans votre navigateur…</p>
          )}
          controls={part === "plane" ? (
            <>
              <Choice question="Quelle forme ont les points ?" value={shape} options={[["bend", "une courbe"], ["line", "une droite"]]} onChange={(next) => { setShape(next); stepper.end(); }} />
              <Choice question="Avec une fonction d’activation ?" value={bend} options={[[true, "oui, tanh"], [false, "non : tout est linéaire"]]} onChange={(next) => { setBend(next); stepper.end(); }} />
            </>
          ) : (
            <Slider question="Quel mois, parmi ceux que le réseau n’a jamais vus ?" value={month} output={`mois ${month + 1}`} min={0} max={RATES.months - 1}
              ends={["le premier", "le dernier"]} onChange={setMonth} />
          )}>
          {part === "plane" ? (
            <>
              <RebuildPlot points={train} rebuilt={train.map((p) => rebuildOne(net, p))} path={manifold(net, train, 120)} line={line} />
              <PlaneLegend />
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)}
                onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
                label={`époque ${epoch} sur ${PLANE.epochs}`} />
              <p className="muted small-text">Le réseau : 2 entrées, {PLANE.hidden} neurones, {PLANE.code} nombre au centre (le goulot), {PLANE.hidden} neurones, 2 sorties. Une époque est un passage sur les {train.length} points d’entraînement.</p>
            </>
          ) : rates && shown ? (
            <>
              <RatePlot real={shown.real} pca={shown.pca} autoencoder={shown.autoencoder} reach={reach} />
              <div className="legend">
                <span><i style={{ background: SKY }} /><b>le mois observé</b></span>
                <span><i style={{ background: CORAL }} /><b>reconstruit par un autoencodeur ({RATES.code} nombres)</b></span>
                <span><i style={{ background: MINT }} /><b>reconstruit par la PCA ({RATES.code} composantes)</b></span>
              </div>
              <p className="muted small-text">Taux simulés : trois mouvements communs additionnés linéairement, plus un bruit, ce qui convient à la PCA. {RATES.months} mois pour l’entraînement, {RATES.months} autres pour le test. {RATES.seeds.length} autoencodeurs partent de poids différents ; la courbe montre le premier. L’échelle s’ajuste à chaque mois.</p>
            </>
          ) : (
            <p className="muted">Entraînement en cours…</p>
          )}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={AUTO_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("bend") && (
                <Choice question="Avec une fonction d’activation ?" value={knobs.bend}
                  options={[[true, "oui, tanh"], [false, "non : tout est linéaire"]]} onChange={(next) => set({ bend: next })} />
              )}
              {challenge.offers.includes("points") && (
                <Slider question="Avec combien de points entraîner le réseau ?" value={POINT_COUNTS.indexOf(knobs.points)} output={String(knobs.points)} min={0} max={POINT_COUNTS.length - 1}
                  ends={["peu", "beaucoup"]} onChange={(index) => set({ points: POINT_COUNTS[index] })} />
              )}
              {challenge.offers.includes("code") && (
                <>
                  <Choice question="Combien de nombres le goulot garde-t-il ?" value={knobs.code} options={[[2, "2 nombres"], [1, "1 seul"]]} onChange={(next) => set({ code: next })} />
                  <p className="muted small-text">Détecter des anomalies ainsi va au-delà du cours : on signale un point que le réseau reconstruit mal.</p>
                </>
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Un autoencodeur est un réseau dont la cible est sa propre entrée : un encodeur résume l’observation en quelques nombres (le goulot), un décodeur la reconstruit.",
            "L’entraînement minimise l’erreur de reconstruction. Il n’y a pas d’étiquettes : c’est une méthode non supervisée.",
            "Sans fonction d’activation, il retrouve les mêmes dimensions que la PCA. Avec elle, il peut se courber.",
            "Il se juge sur des observations nouvelles. Quand les données varient presque linéairement, la PCA suffit.",
          ]}
          source={<>Source : Introduction to Machine Learning, séance 6, partie E. Points et taux simulés, ce ne sont pas les données du cours. Réseaux entraînés en JavaScript dans votre navigateur.{" "}
            <Link to="/pca">Voir aussi la PCA</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Imaginez que vous deviez décrire chaque point par un seul nombre, assez bien pour qu’on puisse le replacer. Le réseau apprend les deux à la fois : comment résumer (l’encodeur) et comment reconstruire (le décodeur).</p>
            <p>Parce que le goulot est étroit, il ne peut pas tout recopier : il doit trouver ce qui varie vraiment. Avec des calculs linéaires, ce qu’il trouve de mieux est la direction de la PCA. Avec une activation comme tanh, ce « résumé » peut suivre une courbe.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>z = encodeur(x)</>} name="le nombre gardé pour le point d’exemple" value={fr(code, 3)} color={SKY} />
              <span>,</span>
              <Term expr={<>x̂ = décodeur(z)</>} name="le point reconstruit" value={pair(example)} color={CORAL} />
              <span>,</span>
              <Term expr={<>min Σ ‖x − x̂‖²</>} name="ce que l’entraînement réduit" value="sur tous les points" color={AMBER} />
            </div>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Le point {pair(EXAMPLE)} passe dans le réseau réglé au moment « Manipuler ». Il ressort en {pair(example)} :</p>
            <div className="panel hand">
              <table className="fit" aria-label="Reconstruction d’un point">
                <thead><tr><td /><th scope="col">x₁</th><th scope="col">x₂</th></tr></thead>
                <tbody>
                  <tr><th scope="row">observé</th>{EXAMPLE.map((v, j) => <td key={j}>{fr(v, 3)}</td>)}</tr>
                  <tr><th scope="row">reconstruit</th>{example.map((v, j) => <td key={j}>{fr(v, 3)}</td>)}</tr>
                  <tr><th scope="row">écart</th>{gaps.map((v, j) => <td key={j}>{fr(v, 3)}</td>)}</tr>
                </tbody>
              </table>
            </div>
            <p>La moyenne des deux écarts vaut {fr((gaps[0] + gaps[1]) / 2, 3)}. L’« erreur de reconstruction » affichée sur cette fiche est cette moyenne, calculée sur tout un ensemble de points.</p>
          </section>
          <section>
            <h2>Sur la courbe des taux, dans le cours</h2>
            <p>Le cours résume les 30 variations mensuelles en 3 nombres, avec un entraînement de novembre 1985 à août 2016 et un test sur la suite (erreurs en points de base) :</p>
            <div className="panel hand">
              <table className="fit" aria-label="Erreurs de reconstruction du cours">
                <thead><tr><th scope="col">Méthode</th><th scope="col">entraînement</th><th scope="col">test</th></tr></thead>
                <tbody>
                  <tr><th scope="row">PCA, 3 composantes</th><td>2,85</td><td>2,50</td></tr>
                  <tr><th scope="row">Autoencodeur, 3 départs</th><td>2,10 à 2,33</td><td>2,59 à 2,80</td></tr>
                </tbody>
              </table>
            </div>
            <p>Meilleur sur les années d’entraînement, moins bon sur les nouvelles : la courbe des taux bouge presque linéairement. Les autoencodeurs paient sur des images, du texte, des données fortement non linéaires.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Avec peu de points et un réseau souple, l’erreur d’entraînement tombe presque à zéro sans que le réseau ait rien compris. Et un goulot aussi large que les données laisse tout recopier : il n’y a plus de résumé.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
