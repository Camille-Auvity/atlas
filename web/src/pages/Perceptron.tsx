import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { ClassPlane, PassTrace } from "../components/lab/perceptronCharts";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  corrections, gapRun, mingleRun, MINGLE_PASSES, MINGLED, OPENING, PERCEPTRON_CHALLENGES, STEPPED, trialRun, widened,
  type Extra, type Keep, type PerceptronChallenge, type PerceptronKnobs,
} from "../lib/challenges/perceptron";
import { perceptron, score, TRUTH, type Labelled, type Line } from "../lib/demos/perceptron";
import { fr } from "../lib/format";
import { correctionReading, corridorReading, mingleReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "one", name: "Une correction à la fois" }, { id: "gap", name: "La largeur du couloir" }, { id: "mingle", name: "Quand les classes se mêlent" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  one: "Les observations sont visitées une à une. Chaque fois que la droite se trompe sur l’une d’elles, elle est corrigée ; sinon, rien ne bouge.",
  gap: "Les deux classes laissent entre elles un couloir vide. Resserrez-le et comptez les corrections.",
  mingle: "Deux nuages qui se recouvrent : aucune droite ne les sépare, le perceptron ne s’arrête donc jamais de lui-même.",
};
const KEEPS: [Keep, string][] = [["last", "La dernière"], ["pocket", "La meilleure, en poche"], ["average", "La moyenne"]];
const EXTRA_OPTIONS: [Extra, string][] = [["none", "Aucune"], ["x1sq", "x₁²"], ["x2sq", "x₂²"], ["product", "x₁ · x₂"]];

const ORDER = "Quel ordre de visite ?";
const WIDTH = "Quelle largeur laisser entre les classes ?";
const STOP = "Après combien de passages s’arrêter ?";
const KEEP = "Quelle droite garder ?";
const EXTRA = "Quelle variable ajouter ?";
const ROOM = "Quelle marge exiger avant de laisser un point ?";

/** Three observations corrected by hand in the course sheet. */
const HAND: Labelled = { points: [[2, 1], [-1, 1], [1, -2]], labels: [1, -1, -1] };
const HAND_RUN = perceptron(HAND, { passes: 10 });
const HAND_ROWS = HAND_RUN.visits.slice(0, HAND.points.length).map((visit, i) => ({
  ...visit,
  before: score(i === 0 ? { w: [0, 0], b: 0 } : HAND_RUN.visits[i - 1].line, HAND.points[i]),
}));
const whole = (v: number) => String(v).replace("-", "−");
/** The side of a line on which a point of the plane falls. */
const sideOf = (line: Line) => (p: number[]) => score(line, p);

/** Every mistake count of the mingled classes, pass after pass. */
const traced = () => Array.from({ length: MINGLE_PASSES }, (_, i) => mingleRun(i + 1));

function Shapes(): JSX.Element {
  return <p className="muted small-text">Ronds bleus : classe +1. Carrés corail : classe −1.</p>;
}

/** The plane of a broken run. */
function Challenged({ challenge, knobs }: { challenge: PerceptronChallenge; knobs: PerceptronKnobs }): JSX.Element {
  const run = trialRun(challenge.id, knobs);
  const frontier: (p: number[]) => number = challenge.id === "xor"
    ? (p) => score(run.line, widened({ points: [p], labels: [1] }, knobs.extra).points[0])
    : sideOf(run.line);
  return (
    <>
      <ClassPlane data={run.data} sides={frontier} ringed={run.wrong} lines={challenge.id === "xor" ? [] : [{ line: run.line, colour: TEXT }]}
        label="Les observations et le partage du plan obtenu avec ces réglages" />
      <Shapes />
      <p className="muted small-text">
        Les observations mal classées sont cerclées.
        {challenge.id === "last" && " La droite dessinée est celle de l’arrêt le plus mal tombé."}
        {challenge.id === "xor" && " Les teintes montrent le côté que le perceptron donne à chaque endroit du plan."}
      </p>
    </>
  );
}

export default function Perceptron(): JSX.Element {
  useDocumentTitle("Atlas — Perceptron");

  const [part, setPart] = useState<Part>("one");
  const [order, setOrder] = useState(OPENING.order);
  const [gap, setGap] = useState(OPENING.gap);
  const [pass, setPass] = useState(OPENING.pass);
  const [broken, setBroken] = useState(() => untouched(PERCEPTRON_CHALLENGES));

  const steps = corrections(order);
  // Step 1 is the start, before any correction; the part opens after the first one.
  const player = useStepper(2, steps.length + 1, 700);
  const made = player.step - 1;
  const current = made > 0 ? steps[made - 1] : undefined;
  const widthRun = gapRun(gap);

  const result = () => {
    if (part === "one") {
      const left = current ? current.left : STEPPED.points.length;
      return (
        <ResultCard wide headline={["Observations mal classées", String(left)]} reading={correctionReading({ step: made, total: steps.length, left })}
          figures={[["Corrections faites", String(made)], ["Passage", String(current ? current.pass : 0)]]} />
      );
    }
    if (part === "gap") {
      return (
        <ResultCard wide headline={["Corrections avant de ne plus se tromper", String(widthRun.corrections)]}
          reading={corridorReading({ corrections: widthRun.corrections, ceiling: widthRun.ceiling })}
          figures={[["Plafond de Novikoff", String(widthRun.ceiling)], ["Marge la plus large (γ)", fr(widthRun.margin, 3)], ["Passages", String(widthRun.passes)]]} />
      );
    }
    const run = mingleRun(pass);
    return (
      <ResultCard wide headline={["Erreurs de la droite du moment", String(run.errors)]} reading={mingleReading({ errors: run.errors, best: run.best })}
        figures={[["La meilleure, gardée en poche", String(run.best)], ["Observations", String(MINGLED.points.length)]]} />
    );
  };

  const chart = () => {
    if (part === "one") {
      const lines = current
        ? [{ line: current.before, colour: MUTED, dashed: true, faint: true }, { line: current.after, colour: TEXT }]
        : [];
      return (
        <>
          <ClassPlane data={STEPPED} lines={lines} sides={current ? sideOf(current.after) : undefined} looked={current?.index}
            label="Les observations et la droite après la correction" />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`Correction ${made} sur ${steps.length}`} />
          <Shapes />
          <p className="muted small-text">Cerclé, le point qui vient de corriger la droite ; en pointillé, la droite d’avant.</p>
        </>
      );
    }
    if (part === "gap") {
      const bank = (shift: number): Line => ({ w: TRUTH.w, b: TRUTH.b + shift });
      return (
        <>
          <ClassPlane data={widthRun.data} sides={sideOf(widthRun.line)}
            lines={[{ line: bank(gap / 2), colour: AMBER, dashed: true, faint: true }, { line: bank(-gap / 2), colour: AMBER, dashed: true, faint: true }, { line: widthRun.line, colour: TEXT }]}
            label="Les deux classes, le couloir vide entre elles et la droite où le perceptron s’arrête" />
          <Shapes />
          <p className="muted small-text">En ambre, les bords du couloir laissé vide autour de la vraie frontière. En trait plein, la droite où le perceptron s’arrête : elle doit seulement séparer les points, pas rester dans le couloir.</p>
        </>
      );
    }
    const run = mingleRun(pass);
    const all = traced();
    return (
      <>
        <ClassPlane data={MINGLED} sides={sideOf(run.line)} lines={[{ line: run.pocket, colour: MINT, dashed: true }, { line: run.line, colour: TEXT }]}
          label="Les deux nuages, la droite du moment et la meilleure gardée en poche" />
        <PassTrace errors={all.map((r) => r.errors)} best={all.map((r) => r.best)} at={pass} label="Erreurs après chaque passage" />
        <Shapes />
        <p className="muted small-text">En trait plein, la droite du moment ; en pointillé vert, la meilleure rencontrée jusque-là.</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/perceptron" title="Perceptron"
      lead="Une droite qu’on corrige à chaque erreur, et rien d’autre : l’ancêtre des neurones d’un réseau."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "one" ? (
            <Slider question={ORDER} value={order} min={1} max={8} ends={["premier", "huitième"]} onChange={(next) => { setOrder(next); player.go(2); }} />
          ) : part === "gap" ? (
            <Slider question={WIDTH} value={gap} output={fr(gap, 2)} min={0.05} max={0.8} step={0.05} ends={["très étroit", "large"]} onChange={(next) => setGap(Math.round(next * 100) / 100)} />
          ) : (
            <Slider question={STOP} value={pass} min={1} max={MINGLE_PASSES} ends={["tôt", "tard"]} onChange={setPass} />
          )}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={PERCEPTRON_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("keep") && <Choice question={KEEP} value={knobs.keep} options={KEEPS} onChange={(keep) => set({ keep })} />}
              {challenge.offers.includes("extra") && <Choice question={EXTRA} value={knobs.extra} options={EXTRA_OPTIONS} onChange={(extra) => set({ extra })} />}
              {challenge.offers.includes("room") && <Slider question={ROOM} value={knobs.room} min={0} max={10} ends={["aucune", "beaucoup"]} onChange={(room) => set({ room })} />}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Le perceptron ne corrige sa droite que lorsqu’elle se trompe : il ajoute aux poids le point fautif, avec le signe de sa classe.",
            "Si une droite sépare les classes, il en trouve une en un nombre fini de corrections, d’autant plus petit que la marge est large.",
            "La droite trouvée est la première qui convient, pas la meilleure : elle dépend de l’ordre de visite et peut frôler les points.",
            "Si aucune droite ne sépare, il ne s’arrête jamais ; il faut garder la meilleure ou la moyenne, ou ajouter des variables.",
          ]}
          source={<>Au-delà des diapositives : la séance 5 d’Introduction to Machine Learning présente le neurone, une somme pondérée puis une activation, mais pas la règle du perceptron. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/reseau-de-neurones">Voir aussi le réseau de neurones</Link> · <Link to="/svm">la machine à vecteurs de support</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Tirer une ficelle entre deux groupes d’objets posés sur une table : tant qu’un objet est du mauvais côté, on déplace un peu la ficelle vers lui.</p>
            <p>Il n’y a ni probabilité ni distance à minimiser : seule compte la réponse, juste ou fausse.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>ŷ = signe(w · x + b)</>} name="la réponse" value={current ? `b = ${whole(Math.round(current.after.b))}` : "b = 0"} color={SKY} />
              <span>,</span>
              <Term expr={<>si y (w · x + b) ≤ 0 : w&nbsp;←&nbsp;w&nbsp;+&nbsp;y&nbsp;x, b&nbsp;←&nbsp;b&nbsp;+&nbsp;y</>} name="la correction, seulement en cas d’erreur" value={`${made} faites`} color={MINT} />
              <span>,</span>
              <Term expr={<>corrections ≤ (R / γ)²</>} name="le plafond de Novikoff" value={`${widthRun.corrections} ≤ ${widthRun.ceiling}`} color={AMBER} />
            </div>
            <p>R est la distance à l’origine de l’observation la plus lointaine et γ la marge la plus large qu’une droite puisse laisser, la constante comptée comme une variable égale à 1.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Trois observations, des poids nuls au départ. Une visite est une erreur quand le score, multiplié par la classe, vaut 0 ou moins.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Le calcul à la main">
                <thead><tr><th scope="col">observation</th><th scope="col">classe</th><th scope="col">score avant</th><th scope="col">w₁ ; w₂ ; b après</th></tr></thead>
                <tbody>
                  {HAND_ROWS.map((row, i) => (
                    <tr key={i}>
                      <th scope="row" className="whole">({HAND.points[i].map(whole).join(" ; ")})</th>
                      <td>{HAND.labels[i] > 0 ? "+1" : "−1"}</td>
                      <td>{whole(row.before)}</td>
                      <td className="whole">{[...row.line.w, row.line.b].map(whole).join(" ; ")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>Ici, à chaque visite, le score multiplié par la classe vaut 0 ou moins : les trois corrigent la droite. Au second passage, les trois observations sont du bon côté : le perceptron s’arrête après {HAND_RUN.corrections} corrections.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>En partant de poids nuls, changer la taille du pas ne change rien : tous les poids sont multipliés d’autant, et la droite reste la même.</p>
            <p>Un perceptron seul ne trace qu’une droite. Pour le ou exclusif, il faut lui fournir la bonne variable ; un réseau, lui, apprend à la fabriquer dans ses couches cachées.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
