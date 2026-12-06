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
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { correctionReading, corridorReading, mingleReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "one", name: tr("Une correction à la fois", "One correction at a time") },
  { id: "gap", name: tr("La largeur du couloir", "The width of the corridor") },
  { id: "mingle", name: tr("Quand les classes se mêlent", "When the classes overlap") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  one: tr("Les observations sont visitées une à une. Chaque fois que la droite se trompe sur l’une d’elles, elle est corrigée ; sinon, rien ne bouge.",
    "The observations are visited one by one. Each time the line gets one of them wrong, it is corrected; otherwise nothing moves."),
  gap: tr("Les deux classes laissent entre elles un couloir vide. Resserrez-le et comptez les corrections.",
    "The two classes leave an empty corridor between them. Narrow it and count the corrections."),
  mingle: tr("Deux nuages qui se recouvrent : aucune droite ne les sépare, le perceptron ne s’arrête donc jamais de lui-même.",
    "Two clouds that overlap: no line separates them, so the perceptron never stops on its own."),
};
const KEEPS: [Keep, string][] = [["last", tr("La dernière", "The last one")], ["pocket", tr("La meilleure, en poche", "The best, in the pocket")], ["average", tr("La moyenne", "The average")]];
const EXTRA_OPTIONS: [Extra, string][] = [["none", tr("Aucune", "None")], ["x1sq", "x₁²"], ["x2sq", "x₂²"], ["product", "x₁ · x₂"]];

const ORDER = tr("Quel ordre de visite ?", "Which visiting order?");
const WIDTH = tr("Quelle largeur laisser entre les classes ?", "How wide a gap between the classes?");
const STOP = tr("Après combien de passages s’arrêter ?", "After how many epochs to stop?");
const KEEP = tr("Quelle droite garder ?", "Which line to keep?");
const EXTRA = tr("Quelle variable ajouter ?", "Which feature to add?");
const ROOM = tr("Quelle marge exiger avant de laisser un point ?", "What margin to demand before leaving a point?");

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
  return <p className="muted small-text">{tr("Ronds bleus : classe +1. Carrés corail : classe −1.", "Blue circles: class +1. Coral squares: class −1.")}</p>;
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
        label={tr("Les observations et le partage du plan obtenu avec ces réglages", "The observations and the split of the plane obtained with these settings")} />
      <Shapes />
      <p className="muted small-text">
        {tr("Les observations mal classées sont cerclées.", "Misclassified observations are circled.")}
        {challenge.id === "last" && tr(" La droite dessinée est celle de l’arrêt le plus mal tombé.", " The line drawn is the one from the unluckiest stop.")}
        {challenge.id === "xor" && tr(" Les teintes montrent le côté que le perceptron donne à chaque endroit du plan.", " The tints show the side the perceptron gives to each place of the plane.")}
      </p>
    </>
  );
}

export default function Perceptron(): JSX.Element {
  useDocumentTitle(tr("Atlas — Perceptron", "Atlas — Perceptron"));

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
        <ResultCard wide headline={[tr("Observations mal classées", "Misclassified observations"), String(left)]} reading={correctionReading({ step: made, total: steps.length, left })}
          figures={[[tr("Corrections faites", "Corrections made"), String(made)], [tr("Passage", "Epoch"), String(current ? current.pass : 0)]]} />
      );
    }
    if (part === "gap") {
      return (
        <ResultCard wide headline={[tr("Corrections avant de ne plus se tromper", "Corrections before making no more mistakes"), String(widthRun.corrections)]}
          reading={corridorReading({ corrections: widthRun.corrections, ceiling: widthRun.ceiling })}
          figures={[[tr("Plafond de Novikoff", "Novikoff ceiling"), String(widthRun.ceiling)], [tr("Marge la plus large (γ)", "Widest margin (γ)"), num(widthRun.margin, 3)], [tr("Passages", "Epochs"), String(widthRun.passes)]]} />
      );
    }
    const run = mingleRun(pass);
    return (
      <ResultCard wide headline={[tr("Erreurs de la droite du moment", "Errors of the current line"), String(run.errors)]} reading={mingleReading({ errors: run.errors, best: run.best })}
        figures={[[tr("La meilleure, gardée en poche", "The best, kept in the pocket"), String(run.best)], [tr("Observations", "Observations"), String(MINGLED.points.length)]]} />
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
            label={tr("Les observations et la droite après la correction", "The observations and the line after the correction")} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`Correction ${made} sur ${steps.length}`, `Correction ${made} of ${steps.length}`)} />
          <Shapes />
          <p className="muted small-text">{tr("Cerclé, le point qui vient de corriger la droite ; en pointillé, la droite d’avant.", "The circled point is the one that just corrected the line; the dashed line is the previous one.")}</p>
        </>
      );
    }
    if (part === "gap") {
      const bank = (shift: number): Line => ({ w: TRUTH.w, b: TRUTH.b + shift });
      return (
        <>
          <ClassPlane data={widthRun.data} sides={sideOf(widthRun.line)}
            lines={[{ line: bank(gap / 2), colour: AMBER, dashed: true, faint: true }, { line: bank(-gap / 2), colour: AMBER, dashed: true, faint: true }, { line: widthRun.line, colour: TEXT }]}
            label={tr("Les deux classes, le couloir vide entre elles et la droite où le perceptron s’arrête", "The two classes, the empty corridor between them and the line where the perceptron stops")} />
          <Shapes />
          <p className="muted small-text">{tr("En ambre, les bords du couloir laissé vide autour de la vraie frontière. En trait plein, la droite où le perceptron s’arrête : elle doit seulement séparer les points, pas rester dans le couloir.", "The amber lines are the edges of the corridor left empty around the true boundary. The solid line is where the perceptron stops: it only has to separate the points, not stay inside the corridor.")}</p>
        </>
      );
    }
    const run = mingleRun(pass);
    const all = traced();
    return (
      <>
        <ClassPlane data={MINGLED} sides={sideOf(run.line)} lines={[{ line: run.pocket, colour: MINT, dashed: true }, { line: run.line, colour: TEXT }]}
          label={tr("Les deux nuages, la droite du moment et la meilleure gardée en poche", "The two clouds, the current line and the best one kept in the pocket")} />
        <PassTrace errors={all.map((r) => r.errors)} best={all.map((r) => r.best)} at={pass} label={tr("Erreurs après chaque passage", "Errors after each epoch")} />
        <Shapes />
        <p className="muted small-text">{tr("En trait plein, la droite du moment ; en pointillé vert, la meilleure rencontrée jusque-là.", "The solid line is the current one; the dashed green line is the best met so far.")}</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/perceptron" title="Perceptron"
      lead={tr("Une droite qu’on corrige à chaque erreur, et rien d’autre : l’ancêtre des neurones d’un réseau.", "A line corrected at every mistake, and nothing else: the ancestor of a network’s neurons.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "one" ? (
            <Slider question={ORDER} value={order} min={1} max={8} ends={[tr("premier", "first"), tr("huitième", "eighth")]} onChange={(next) => { setOrder(next); player.go(2); }} />
          ) : part === "gap" ? (
            <Slider question={WIDTH} value={gap} output={num(gap, 2)} min={0.05} max={0.8} step={0.05} ends={[tr("très étroit", "very narrow"), tr("large", "wide")]} onChange={(next) => setGap(Math.round(next * 100) / 100)} />
          ) : (
            <Slider question={STOP} value={pass} min={1} max={MINGLE_PASSES} ends={[tr("tôt", "early"), tr("tard", "late")]} onChange={setPass} />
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
              {challenge.offers.includes("room") && <Slider question={ROOM} value={knobs.room} min={0} max={10} ends={[tr("aucune", "none"), tr("beaucoup", "a lot")]} onChange={(room) => set({ room })} />}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            tr("Le perceptron ne corrige sa droite que lorsqu’elle se trompe : il ajoute aux poids le point fautif, avec le signe de sa classe.", "The perceptron corrects its line only when it is wrong: it adds the offending point to the weights, with the sign of its class."),
            tr("Si une droite sépare les classes, il en trouve une en un nombre fini de corrections, d’autant plus petit que la marge est large.", "If a line separates the classes, it finds one in a finite number of corrections, smaller the wider the margin."),
            tr("La droite trouvée est la première qui convient, pas la meilleure : elle dépend de l’ordre de visite et peut frôler les points.", "The line it finds is the first one that works, not the best: it depends on the visiting order and can graze the points."),
            tr("Si aucune droite ne sépare, il ne s’arrête jamais ; il faut garder la meilleure ou la moyenne, ou ajouter des variables.", "If no line separates, it never stops; you have to keep the best line or the average, or add features."),
          ]}
          source={tr(<>Au-delà des diapositives : la séance 5 d’Introduction to Machine Learning présente le neurone, une somme pondérée puis une activation, mais pas la règle du perceptron. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
            <Link to="/reseau-de-neurones">Voir aussi le réseau de neurones</Link> · <Link to="/svm">la machine à vecteurs de support</Link></>,
            <>Beyond the slides: session 5 of Introduction to Machine Learning presents the neuron, a weighted sum then an activation, but not the perceptron rule. Simulated data, computed in JavaScript in your browser.{" "}
            <Link to="/reseau-de-neurones">See also the neural network</Link> · <Link to="/svm">the support vector machine</Link></>)}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Tirer une ficelle entre deux groupes d’objets posés sur une table : tant qu’un objet est du mauvais côté, on déplace un peu la ficelle vers lui.", "Stretching a string between two groups of objects on a table: as long as an object is on the wrong side, you move the string a little toward it.")}</p>
            <p>{tr("Il n’y a ni probabilité ni distance à minimiser : seule compte la réponse, juste ou fausse.", "There is no probability and no distance to minimize: only the answer counts, right or wrong.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>ŷ = {tr("signe", "sign")}(w · x + b)</>} name={tr("la réponse", "the answer")} value={current ? `b = ${whole(Math.round(current.after.b))}` : "b = 0"} color={SKY} />
              <span>,</span>
              <Term expr={<>{tr("si", "if")} y (w · x + b) ≤ 0{tr(" :", ":")} w&nbsp;←&nbsp;w&nbsp;+&nbsp;y&nbsp;x, b&nbsp;←&nbsp;b&nbsp;+&nbsp;y</>} name={tr("la correction, seulement en cas d’erreur", "the correction, only on a mistake")} value={tr(`${made} faites`, `${made} made`)} color={MINT} />
              <span>,</span>
              <Term expr={<>corrections ≤ (R / γ)²</>} name={tr("le plafond de Novikoff", "the Novikoff ceiling")} value={`${widthRun.corrections} ≤ ${widthRun.ceiling}`} color={AMBER} />
            </div>
            <p>{tr("R est la distance à l’origine de l’observation la plus lointaine et γ la marge la plus large qu’une droite puisse laisser, la constante comptée comme une variable égale à 1.", "R is the distance from the origin of the farthest observation and γ the widest margin a line can leave, the constant counted as a feature equal to 1.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("Trois observations, des poids nuls au départ. Une visite est une erreur quand le score, multiplié par la classe, vaut 0 ou moins.", "Three observations, weights of zero at the start. A visit is a mistake when the score, multiplied by the class, is 0 or less.")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
                <thead><tr><th scope="col">{tr("observation", "observation")}</th><th scope="col">{tr("classe", "class")}</th><th scope="col">{tr("score avant", "score before")}</th><th scope="col">{tr("w₁ ; w₂ ; b après", "w₁; w₂; b after")}</th></tr></thead>
                <tbody>
                  {HAND_ROWS.map((row, i) => (
                    <tr key={i}>
                      <th scope="row" className="whole">({HAND.points[i].map(whole).join(tr(" ; ", "; "))})</th>
                      <td>{HAND.labels[i] > 0 ? "+1" : "−1"}</td>
                      <td>{whole(row.before)}</td>
                      <td className="whole">{[...row.line.w, row.line.b].map(whole).join(tr(" ; ", "; "))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>{tr(`Ici, à chaque visite, le score multiplié par la classe vaut 0 ou moins : les trois corrigent la droite. Au second passage, les trois observations sont du bon côté : le perceptron s’arrête après ${HAND_RUN.corrections} corrections.`, `Here, at each visit, the score multiplied by the class is 0 or less: all three correct the line. On the second epoch, all three observations are on the right side: the perceptron stops after ${HAND_RUN.corrections} corrections.`)}</p>
          </section>
          <section>
            <h2>{tr("Les pièges", "The pitfalls")}</h2>
            <p>{tr("En partant de poids nuls, changer la taille du pas ne change rien : tous les poids sont multipliés d’autant, et la droite reste la même.", "Starting from weights of zero, changing the step size changes nothing: all the weights are multiplied by the same factor, and the line stays the same.")}</p>
            <p>{tr("Un perceptron seul ne trace qu’une droite. Pour le ou exclusif, il faut lui fournir la bonne variable ; un réseau, lui, apprend à la fabriquer dans ses couches cachées.", "A lone perceptron only draws a line. For the exclusive or, you have to supply the right feature; a network, on the other hand, learns to build it in its hidden layers.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
