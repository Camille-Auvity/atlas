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
import { fr } from "../lib/format";
import { learnReading, restReading, scoresReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "scores", name: "Des scores aux probabilités" }, { id: "learn", name: "Apprendre les frontières" }, { id: "rest", name: "Un contre tous" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  scores: "Un client reçoit un score par classe. Softmax en fait des probabilités qui se partagent 100 %. Déplacez les scores.",
  learn: "Le modèle apprend les poids de chaque score. Rejouez l’apprentissage et regardez les trois territoires se former.",
  rest: "Autre façon de faire : trois régressions logistiques, chacune répondant oui ou non pour sa classe, sans consulter les autres.",
};
type Done = "none" | "shift" | "double";
const APPLIED: Record<Done, (z: number) => number> = { none: (z) => z, shift: (z) => z + 10, double: (z) => 2 * z };
const SCORES = ["Score « remboursé » (z₁)", "Score « en retard » (z₂)", "Score « défaut » (z₃)"];
const VIOLET = "var(--violet)";

const percent = (v: number, digits = 0) => `${fr(v * 100, digits)} %`;
/** A number of any size, written out in full with three significant figures. */
const written = (v: number) => v.toLocaleString("fr-FR", { maximumSignificantDigits: 3 });
const quoted = (k: number) => `« ${CLASSES[k]} »`;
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
      <ClassPlane rows={run.rows} paint={paint} label="Les clients et les territoires du modèle à réparer" />
      <Key />
      <p className="muted small-text">
        {challenge.id === "abstain" ? "La couleur dit la classe répondue ; les zones vides sont celles où le modèle se tait."
          : "La couleur dit la classe la plus probable ; elle pâlit quand le modèle hésite."}
      </p>
    </>
  );
}

export default function Multiclass(): JSX.Element {
  useDocumentTitle("Atlas — Softmax et plusieurs classes");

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
      <Slider question="Première caractéristique du client (x₁)" value={client[0]} output={fr(client[0], 2)} min={0} max={1} step={0.01}
        onChange={(next) => setClient([next, client[1]])} />
      <Slider question="Seconde caractéristique (x₂)" value={client[1]} output={fr(client[1], 2)} min={0} max={1} step={0.01}
        onChange={(next) => setClient([client[0], next])} />
    </>
  );

  const result = () => {
    if (part === "scores") {
      return (
        <ResultCard wide headline={["Probabilité de la classe en tête", percent(shares[top])]} reading={scoresReading({ done, top: shares[top] })}
          figures={[["Classe en tête", CLASSES[top]], ...shares.map((p, k): [string, string] => [quoted(k), percent(p)])]} />
      );
    }
    if (part === "learn") {
      return (
        <ResultCard wide headline={["Perte moyenne à l’entraînement", fr(crossEntropy(model, MAIN.train), 3)]}
          reading={learnReading({ steps, top: Math.max(...answered) })}
          figures={[
            ...answered.map((p, k): [string, string] => [quoted(k), percent(p)]),
            ["Pas d’apprentissage", String(steps)],
            ["Erreur sur de nouveaux clients", percent(errorRate(model, MAIN.test), 1)],
          ]} />
      );
    }
    return (
      <ResultCard wide headline={["Somme des trois réponses", percent(sum)]} reading={restReading({ sum })}
        figures={[
          ...alone.map((p, k): [string, string] => [`${quoted(k)} ?`, percent(p)]),
          ["Erreur sur du neuf, un contre tous", percent(errorRate(oneVsRest(), MAIN.test), 1)],
          ["Erreur sur du neuf, softmax", percent(errorRate(mainPath()[STEPS[STEPS.length - 1]], MAIN.test), 1)],
        ]} />
    );
  };

  const chart = () => {
    if (part === "scores") {
      return (
        <>
          <p className="muted small-text">Les scores, sur une échelle sans bornes.</p>
          <ClassBars names={CLASSES} values={z} texts={z.map((v) => fr(v, 1))} min={-10} max={20} label="Les trois scores du client" />
          <p className="muted small-text">Les probabilités : exp de chaque score, divisée par leur somme.</p>
          <ClassBars names={CLASSES} values={shares} texts={shares.map((p) => percent(p))} max={1} label="Les trois probabilités du client" />
        </>
      );
    }
    if (part === "learn") {
      return (
        <>
          <ClassPlane rows={MAIN.train} paint={(p) => shade(probabilities(model, p))} client={client} onSelect={setClient}
            label="Les clients, les territoires appris et le nouveau client" />
          <Key also={<span><i style={{ background: TEXT }} /><b>le losange : le nouveau client</b></span>} />
          <PlayBar playing={player.running} onToggle={player.toggle} onBack={() => player.go(player.step - 1)}
            onForward={() => player.go(player.step + 1)} onReset={() => player.go(1)} speed={player.speed} onSpeed={player.setSpeed}
            label={`${steps} pas sur ${STEPS[STEPS.length - 1]}`} />
          <ClassBars names={CLASSES} values={answered} texts={answered.map((p) => percent(p))} max={1} label="Les probabilités du nouveau client" />
          <p className="muted small-text">{MAIN.train.length} anciens clients simulés. La couleur pâlit quand le modèle hésite ; l’erreur sur les nouveaux est mesurée sur {MAIN.test.length} autres.</p>
        </>
      );
    }
    return (
      <>
        <ClassPlane rows={MAIN.train} paint={(p) => claimed(independent(oneVsRest(), p))} client={client} onSelect={setClient}
          label="Les clients, les zones réclamées par chaque modèle et le nouveau client" />
        <Key also={<span><i style={{ background: VIOLET }} /><b>deux modèles disent oui</b></span>} />
        <ClassBars names={CLASSES} values={alone} texts={alone.map((p) => percent(p))} max={1} label="Les trois réponses séparées pour le nouveau client" />
        <p className="muted small-text">Une couleur : un seul modèle dit « oui » (plus d’une chance sur deux). Une zone vide : aucun ne le dit. Pour trancher, on prend la réponse la plus haute.</p>
      </>
    );
  };

  return (
    <ThreeMoments to="/softmax" title="Softmax et plusieurs classes"
      lead="Un score par classe, puis une règle qui en fait des probabilités se partageant 100 %. La régression logistique, quand il y a plus de deux réponses."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()}
          controls={part === "scores" ? (
            <>
              {SCORES.map((question, k) => (
                <Slider key={question} question={question} value={given[k]} output={fr(given[k], 1)} min={-5} max={5} step={0.5}
                  onChange={(next) => setGiven(given.map((v, j) => (j === k ? next : v)))} />
              ))}
              <Choice question="Que faire aux trois scores ?" value={done} options={[["none", "Rien"], ["shift", "+ 10 à chacun"], ["double", "× 2 chacun"]]} onChange={setDone} />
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
                <Slider question="Par quelle température diviser les scores (T) ?" value={TEMPERATURES.indexOf(knobs.temperature)} output={written(knobs.temperature)}
                  min={0} max={TEMPERATURES.length - 1} ends={["tels quels", "très aplatis"]} onChange={(i) => set({ temperature: TEMPERATURES[i] })} />
              )}
              {challenge.offers.includes("weight") && (
                <Slider question="Combien de fois compter un client en retard ?" value={knobs.weight} output={`× ${knobs.weight}`}
                  min={WEIGHTS.min} max={WEIGHTS.max} ends={["une fois", `${WEIGHTS.max} fois`]} onChange={(next) => set({ weight: next })} />
              )}
              {challenge.offers.includes("threshold") && (
                <Slider question="En dessous de quelle confiance ne pas répondre ?" value={THRESHOLDS.indexOf(knobs.threshold)} output={percent(knobs.threshold)}
                  min={0} max={THRESHOLDS.length - 1} ends={["toujours répondre", "presque jamais"]} onChange={(i) => set({ threshold: THRESHOLDS[i] })} />
              )}
            </>
          )} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "Softmax transforme un score par classe en probabilités positives qui font 100 %.",
            "Seuls les écarts entre les scores comptent. Diviser tous les scores par une température T les aplatit (T > 1) ou les creuse (T < 1).",
            "On apprend les poids en abaissant l’entropie croisée : la moyenne de −ln de la probabilité donnée à la bonne classe.",
            "Des probabilités qui font 100 % ne sont pas pour autant justes : vérifiez-les sur des données mises de côté.",
          ]}
          source={<>Au-delà des diapositives : Introduction to Machine Learning traite la régression logistique à deux classes (séance 2), pas softmax ni les problèmes à trois classes ou plus. Clients simulés, apprentissage par descente de gradient en JavaScript dans votre navigateur.{" "}
            <Link to="/regression-logistique">Voir aussi la régression logistique</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Chaque classe a sa propre addition pondérée des caractéristiques : son score. Le plus grand score désigne la classe ; softmax dit de combien, en probabilités.</p>
            <p>Avec deux classes, c’est exactement la régression logistique, appliquée à l’écart entre les deux scores.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>pₖ = exp(zₖ / T) / Σ exp(z<sub>j</sub> / T)</>} name="la probabilité de la classe en tête, avec T = 1" value={percent(shares[top])} color={MINT} />
              <span>,</span>
              <Term expr={<>zₖ = wₖ · x + bₖ</>} name="le score de la classe en tête" value={fr(z[top], 1)} color={AMBER} />
              <span>,</span>
              <Term expr={<>perte = −ln p(vraie classe)</>} name="si la classe en tête est la bonne" value={fr(-Math.log(shares[top]), 3)} color={CORAL} />
            </div>
            <p>La température T ne change jamais la classe en tête : elle règle seulement l’assurance avec laquelle on l’annonce. C’est le même réglage que celui des modèles de langage.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>L’exponentielle de chaque score, puis la part de chacune dans la somme. Les scores sont ceux de « Des scores aux probabilités ».</p>
            <div className="panel hand">
              <table className="fit" aria-label="Le calcul à la main">
                <thead><tr><th scope="col">classe</th><th scope="col">z</th><th scope="col">exp(z)</th><th scope="col">p</th></tr></thead>
                <tbody>
                  {CLASSES.map((name, k) => <tr key={name}><th scope="row">{name}</th><td>{fr(z[k], 1)}</td><td>{written(Math.exp(z[k]))}</td><td>{percent(shares[k], 1)}</td></tr>)}
                  <tr><th scope="row">somme</th><td /><td>{written(z.reduce((t, v) => t + Math.exp(v), 0))}</td><td>100 %</td></tr>
                </tbody>
              </table>
            </div>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>Softmax partage toujours 100 % entre les classes qu’elle connaît, même pour un cas qui ne ressemble à aucune. Prévoyez un seuil en dessous duquel un humain décide.</p>
            <p>Une classe rare peut ne presque jamais l’emporter : regardez ce que le modèle retrouve classe par classe, pas seulement l’erreur totale. Et si les classes ne s’excluent pas, un client pouvant en avoir plusieurs, ce sont des réponses séparées qu’il faut, pas softmax.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
