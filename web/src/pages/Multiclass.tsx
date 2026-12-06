import { useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { ClassBars, ClassPlane, type Paint } from "../components/lab/softmaxCharts";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CLASS_COLORS, CORAL, MINT, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  CLASSES, MAIN, mainPath, oneVsRest, SOFTMAX_CHALLENGES, softmaxRun, STEPS, TEMPERATURES, THRESHOLDS, WEIGHTS,
  type SoftmaxChallenge, type SoftmaxKnobs,
} from "../lib/challenges/softmax";
import { crossEntropy, errorRate, independent, probabilities, softmax } from "../lib/demos/softmax";
import { num, percentOf } from "../lib/format";
import { learnReading, restReading, scoresReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LOCALE, tr } from "../lib/i18n";

const PARTS = [
  { id: "scores", name: tr("Des scores aux probabilités", "From scores to probabilities") },
  { id: "learn", name: tr("Apprendre les frontières", "Learning the boundaries") },
  { id: "rest", name: tr("Un contre tous", "One against the rest") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  scores: tr(
    "Un client reçoit un score par classe. Softmax en fait des probabilités qui se partagent 100 %. Déplacez les scores.",
    "A client gets one score per class. Softmax turns them into probabilities that share 100%. Move the scores.",
  ),
  learn: tr(
    "Le modèle apprend les poids de chaque score. Rejouez l’apprentissage et regardez les trois territoires se former.",
    "The model learns the weights of each score. Replay the training and watch the three territories form.",
  ),
  rest: tr(
    "Autre façon de faire : trois régressions logistiques, chacune répondant oui ou non pour sa classe, sans consulter les autres.",
    "Another way: three logistic regressions, each answering yes or no for its own class, without consulting the others.",
  ),
};
type Done = "none" | "shift" | "double";
const APPLIED: Record<Done, (z: number) => number> = { none: (z) => z, shift: (z) => z + 10, double: (z) => 2 * z };
const SCORES = tr(
  ["Score « remboursé » (z₁)", "Score « en retard » (z₂)", "Score « défaut » (z₃)"],
  ["Score “repaid” (z₁)", "Score “late” (z₂)", "Score “default” (z₃)"],
);
const VIOLET = "var(--violet)";

const percent = (v: number, digits = 0) => percentOf(v, digits);
/** A number of any size, written out in full with three significant figures. */
const written = (v: number) => v.toLocaleString(LOCALE, { maximumSignificantDigits: 3 });
const quoted = (k: number) => tr(`« ${CLASSES[k]} »`, `“${CLASSES[k]}”`);
const mostLikely = (p: number[]) => p.indexOf(Math.max(...p));

/** The colour of the likeliest class, paler the less it stands out from a third. */
const shade = (p: number[]): Paint => ({ color: CLASS_COLORS[mostLikely(p)], opacity: 0.05 + 0.6 * Math.max(0, Math.max(...p) - 1 / 3) });

/** Where one model alone says yes, its colour; where two do, violet; where none does, nothing. */
const claimed = (p: number[]): Paint => {
  const yes = p.flatMap((v, k) => (v > 0.5 ? [k] : []));
  if (yes.length === 0) return null;
  return { color: yes.length > 1 ? VIOLET : CLASS_COLORS[yes[0]], opacity: 0.28 };
};

function Key({ also }: { also?: JSX.Element }): JSX.Element {
  return (
    <div className="legend">
      {CLASSES.map((name, k) => <span key={name}><i style={{ background: CLASS_COLORS[k] }} /><b>{name}</b></span>)}
      {also}
    </div>
  );
}

/** The chart of a broken model. */
function Challenged({ challenge, knobs }: { challenge: SoftmaxChallenge; knobs: SoftmaxKnobs }): JSX.Element {
  const run = softmaxRun(challenge.id, knobs);
  const paint = (point: number[]): Paint => {
    const p = probabilities(run.model, point, challenge.id === "facade" ? knobs.temperature : 1);
    return challenge.id === "abstain" && Math.max(...p) < knobs.threshold ? null : shade(p);
  };
  return (
    <>
      <ClassPlane rows={run.rows} paint={paint} label={tr("Les clients et les territoires du modèle à réparer", "The clients and the territories of the model to fix")} />
      <Key />
      <p className="muted small-text">
        {challenge.id === "abstain" ? tr("La couleur dit la classe répondue ; les zones vides sont celles où le modèle se tait.", "The color shows the class answered; the empty areas are those where the model stays silent.")
          : tr("La couleur dit la classe la plus probable ; elle pâlit quand le modèle hésite.", "The color shows the most likely class; it fades when the model hesitates.")}
      </p>
    </>
  );
}

export default function Multiclass(): JSX.Element {
  useDocumentTitle(tr("Atlas — Softmax et plusieurs classes", "Atlas — Softmax and multiple classes"));

  const [part, setPart] = useState<Part>("scores");
  const [given, setGiven] = useState([2, 1, 0]);
  const [done, setDone] = useState<Done>("none");
  const [client, setClient] = useState<[number, number]>([0.5, 0.52]);
  const [broken, setBroken] = useState(() => untouched(SOFTMAX_CHALLENGES));
  const player = useStepper(STEPS.length, STEPS.length, 700);

  const z = given.map(APPLIED[done]);
  const shares = softmax(z);
  const top = mostLikely(shares);
  const steps = STEPS[player.step - 1];
  const model = mainPath()[steps];
  const answered = probabilities(model, client);
  const alone = independent(oneVsRest(), client);
  const sum = alone.reduce((a, b) => a + b, 0);

  const place = (
    <>
      <Slider question={tr("Première caractéristique du client (x₁)", "First feature of the client (x₁)")} value={client[0]} output={num(client[0], 2)} min={0} max={1} step={0.01}
        onChange={(next) => setClient([next, client[1]])} />
      <Slider question={tr("Seconde caractéristique (x₂)", "Second feature (x₂)")} value={client[1]} output={num(client[1], 2)} min={0} max={1} step={0.01}
        onChange={(next) => setClient([client[0], next])} />
    </>
  );

  const result = () => {
    if (part === "scores") {
      return (
        <ResultCard wide headline={[tr("Probabilité de la classe en tête", "Probability of the top class"), percent(shares[top])]} reading={scoresReading({ done, top: shares[top] })}
          figures={[[tr("Classe en tête", "Top class"), CLASSES[top]], ...shares.map((p, k): [string, string] => [quoted(k), percent(p)])]} />
      );
    }
    if (part === "learn") {
      return (
        <ResultCard wide headline={[tr("Perte moyenne à l’entraînement", "Average loss on the training set"), num(crossEntropy(model, MAIN.train), 3)]}
          reading={learnReading({ steps, top: Math.max(...answered) })}
          figures={[
            ...answered.map((p, k): [string, string] => [quoted(k), percent(p)]),
            [tr("Pas d’apprentissage", "Training steps"), String(steps)],
            [tr("Erreur sur de nouveaux clients", "Error on new clients"), percent(errorRate(model, MAIN.test), 1)],
          ]} />
      );
    }
    return (
      <ResultCard wide headline={[tr("Somme des trois réponses", "Sum of the three answers"), percent(sum)]} reading={restReading({ sum })}
        figures={[
          ...alone.map((p, k): [string, string] => [`${quoted(k)} ?`, percent(p)]),
          [tr("Erreur sur du neuf, un contre tous", "Error on new data, one against the rest"), percent(errorRate(oneVsRest(), MAIN.test), 1)],
          [tr("Erreur sur du neuf, softmax", "Error on new data, softmax"), percent(errorRate(mainPath()[STEPS[STEPS.length - 1]], MAIN.test), 1)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "scores") {
      return (
        <>
          <p className="muted small-text">{tr("Les scores, sur une échelle sans bornes.", "The scores, on an unbounded scale.")}</p>
          <ClassBars names={CLASSES} values={z} texts={z.map((v) => num(v, 1))} min={-10} max={20} label={tr("Les trois scores du client", "The client’s three scores")} />
          <p className="muted small-text">{tr("Les probabilités : exp de chaque score, divisée par leur somme.", "The probabilities: exp of each score, divided by their sum.")}</p>
          <ClassBars names={CLASSES} values={shares} texts={shares.map((p) => percent(p))} max={1} label={tr("Les trois probabilités du client", "The client’s three probabilities")} />
        </>
      );
    }
    if (part === "learn") {
      return (
        <>
          <ClassPlane rows={MAIN.train} paint={(p) => shade(probabilities(model, p))} client={client} onSelect={setClient}
            label={tr("Les clients, les territoires appris et le nouveau client", "The clients, the learned territories and the new client")} />
          <Key also={<span><i style={{ background: TEXT }} /><b>{tr("le losange : le nouveau client", "the diamond: the new client")}</b></span>} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={tr(`${steps} pas sur ${STEPS[STEPS.length - 1]}`, `${steps} steps of ${STEPS[STEPS.length - 1]}`)} />
          <ClassBars names={CLASSES} values={answered} texts={answered.map((p) => percent(p))} max={1} label={tr("Les probabilités du nouveau client", "The new client’s probabilities")} />
          <p className="muted small-text">{tr(<>{MAIN.train.length} anciens clients simulés. La couleur pâlit quand le modèle hésite ; l’erreur sur les nouveaux est mesurée sur {MAIN.test.length} autres.</>, <>{MAIN.train.length} simulated past clients. The color fades when the model hesitates; the error on new ones is measured on {MAIN.test.length} others.</>)}</p>
        </>
      );
    }
    return (
      <>
        <ClassPlane rows={MAIN.train} paint={(p) => claimed(independent(oneVsRest(), p))} client={client} onSelect={setClient}
          label={tr("Les clients, les zones réclamées par chaque modèle et le nouveau client", "The clients, the areas claimed by each model and the new client")} />
        <Key also={<span><i style={{ background: VIOLET }} /><b>{tr("deux modèles disent oui", "two models say yes")}</b></span>} />
        <ClassBars names={CLASSES} values={alone} texts={alone.map((p) => percent(p))} max={1} label={tr("Les trois réponses séparées pour le nouveau client", "The three separate answers for the new client")} />
        <p className="muted small-text">{tr("Une couleur : un seul modèle dit « oui » (plus d’une chance sur deux). Une zone vide : aucun ne le dit. Pour trancher, on prend la réponse la plus haute.", "One color: a single model says “yes” (better than even odds). An empty area: none says it. To decide, the highest answer wins.")}</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/softmax" title={tr("Softmax et plusieurs classes", "Softmax and multiple classes")}
      lead={tr("Un score par classe, puis une règle qui en fait des probabilités se partageant 100 %. La régression logistique, quand il y a plus de deux réponses.", "One score per class, then a rule that turns them into probabilities sharing 100%. Logistic regression, when there are more than two answers.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "scores" ? (
            <>
              {SCORES.map((question, k) => (
                <Slider key={question} question={question} value={given[k]} output={num(given[k], 1)} min={-5} max={5} step={0.5}
                  onChange={(next) => setGiven(given.map((v, j) => (j === k ? next : v)))} />
              ))}
              <Choice question={tr("Que faire aux trois scores ?", "What should be done to the three scores?")} value={done} options={[["none", tr("Rien", "Nothing")], ["shift", tr("+ 10 à chacun", "+ 10 to each")], ["double", tr("× 2 chacun", "× 2 each")]]} onChange={setDone} />
            </>
          ) : place}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={SOFTMAX_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("temperature") && (
                <Slider question={tr("Par quelle température diviser les scores (T) ?", "By what temperature should the scores be divided (T)?")} value={TEMPERATURES.indexOf(knobs.temperature)} output={written(knobs.temperature)}
                  min={0} max={TEMPERATURES.length - 1} ends={tr(["tels quels", "très aplatis"], ["as they are", "very flattened"])} onChange={(i) => set({ temperature: TEMPERATURES[i] })} />
              )}
              {challenge.offers.includes("weight") && (
                <Slider question={tr("Combien de fois compter un client en retard ?", "How many times should a late client be counted?")} value={knobs.weight} output={`× ${knobs.weight}`}
                  min={WEIGHTS.min} max={WEIGHTS.max} ends={tr(["une fois", `${WEIGHTS.max} fois`], ["once", `${WEIGHTS.max} times`])} onChange={(next) => set({ weight: next })} />
              )}
              {challenge.offers.includes("threshold") && (
                <Slider question={tr("En dessous de quelle confiance ne pas répondre ?", "Below what confidence should the model not answer?")} value={THRESHOLDS.indexOf(knobs.threshold)} output={percent(knobs.threshold)}
                  min={0} max={THRESHOLDS.length - 1} ends={tr(["toujours répondre", "presque jamais"], ["always answer", "almost never"])} onChange={(i) => set({ threshold: THRESHOLDS[i] })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={tr([
            "Softmax transforme un score par classe en probabilités positives qui font 100 %.",
            "Seuls les écarts entre les scores comptent. Diviser tous les scores par une température T les aplatit (T > 1) ou les creuse (T < 1).",
            "On apprend les poids en abaissant l’entropie croisée : la moyenne de −ln de la probabilité donnée à la bonne classe.",
            "Des probabilités qui font 100 % ne sont pas pour autant justes : vérifiez-les sur des données mises de côté.",
          ], [
            "Softmax turns one score per class into positive probabilities that add up to 100%.",
            "Only the gaps between the scores matter. Dividing all the scores by a temperature T flattens them (T > 1) or sharpens them (T < 1).",
            "The weights are learned by lowering the cross-entropy: the average of −ln of the probability given to the right class.",
            "Probabilities that add up to 100% are not necessarily right: check them on held-out data.",
          ])}
          source={tr(
            <>Au-delà des diapositives : Introduction to Machine Learning traite la régression logistique à deux classes (séance 2), pas softmax ni les problèmes à trois classes ou plus. Clients simulés, apprentissage par descente de gradient en JavaScript dans votre navigateur.{" "}
              <Link to="/regression-logistique">Voir aussi la régression logistique</Link></>,
            <>Beyond the slides: Introduction to Machine Learning covers two-class logistic regression (session 2), not softmax or problems with three or more classes. Simulated clients, training by gradient descent in JavaScript in your browser.{" "}
              <Link to="/regression-logistique">See also logistic regression</Link></>,
          )}>
          <section>
            <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
            <p>{tr("Chaque classe a sa propre addition pondérée des caractéristiques : son score. Le plus grand score désigne la classe ; softmax dit de combien, en probabilités.", "Each class has its own weighted sum of the features: its score. The largest score picks the class; softmax says by how much, in probabilities.")}</p>
            <p>{tr("Avec deux classes, c’est exactement la régression logistique, appliquée à l’écart entre les deux scores.", "With two classes, it is exactly logistic regression, applied to the gap between the two scores.")}</p>
          </section>
          <section>
            <h2>{tr("La formule, en direct", "The formula, live")}</h2>
            <div className="formula panel">
              <Term expr={<>pₖ = exp(zₖ / T) / Σ exp(z<sub>j</sub> / T)</>} name={tr("la probabilité de la classe en tête, avec T = 1", "the probability of the top class, with T = 1")} value={percent(shares[top])} color={MINT} />
              <span>,</span>
              <Term expr={<>zₖ = wₖ · x + bₖ</>} name={tr("le score de la classe en tête", "the score of the top class")} value={num(z[top], 1)} color={AMBER} />
              <span>,</span>
              <Term expr={<>{tr("perte", "loss")} = −ln p({tr("vraie classe", "true class")})</>} name={tr("si la classe en tête est la bonne", "if the top class is the right one")} value={num(-Math.log(shares[top]), 3)} color={CORAL} />
            </div>
            <p>{tr("La température T ne change jamais la classe en tête : elle règle seulement l’assurance avec laquelle on l’annonce. C’est le même réglage que celui des modèles de langage.", "The temperature T never changes the top class: it only sets how confidently it is announced. It is the same setting as in language models.")}</p>
          </section>
          <section>
            <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
            <p>{tr("L’exponentielle de chaque score, puis la part de chacune dans la somme. Les scores sont ceux de « Des scores aux probabilités ».", "The exponential of each score, then the share of each in the sum. The scores are those of “From scores to probabilities”.")}</p>
            <div className="panel hand">
              <table className="fit" aria-label={tr("Le calcul à la main", "The calculation by hand")}>
                <thead><tr><th scope="col">{tr("classe", "class")}</th><th scope="col">z</th><th scope="col">exp(z)</th><th scope="col">p</th></tr></thead>
                <tbody>
                  {CLASSES.map((name, k) => <tr key={name}><th scope="row">{name}</th><td>{num(z[k], 1)}</td><td>{written(Math.exp(z[k]))}</td><td>{percent(shares[k], 1)}</td></tr>)}
                  <tr><th scope="row">{tr("somme", "sum")}</th><td /><td>{written(z.reduce((t, v) => t + Math.exp(v), 0))}</td><td>{percentOf(1)}</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>{tr("Les pièges", "Pitfalls")}</h2>
            <p>{tr("Softmax partage toujours 100 % entre les classes qu’elle connaît, même pour un cas qui ne ressemble à aucune. Prévoyez un seuil en dessous duquel un humain décide.", "Softmax always shares 100% among the classes it knows, even for a case that resembles none of them. Set a threshold below which a human decides.")}</p>
            <p>{tr("Une classe rare peut ne presque jamais l’emporter : regardez ce que le modèle retrouve classe par classe, pas seulement l’erreur totale. Et si les classes ne s’excluent pas, un client pouvant en avoir plusieurs, ce sont des réponses séparées qu’il faut, pas softmax.", "A rare class may almost never win: look at what the model finds class by class, not only the total error. And if the classes do not exclude each other, a client being able to have several, what you need is separate answers, not softmax.")}</p>
          </section>
        </CourseSheet>
      )} />
  );
}
