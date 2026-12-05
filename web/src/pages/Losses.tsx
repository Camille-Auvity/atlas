import { useMemo, useRef, useState, type JSX, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { BoundaryPlot, Legend, LinesPlot, MarginCurves, ProbabilityCurves, ResidualCurves, StepsTrace } from "../components/lab/lossCharts";
import { LINE_COLORS, MARGIN_COLORS, PROBABILITY_COLORS } from "../components/lab/lossColors";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, cx, cy, dataX, dataY, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  boundaryRun, LONE, LOSS_CHALLENGES, lineRun, missOf, OPENING, RATES, stepsRun, THRESHOLDS, type LossChallenge, type LossKnobs,
} from "../lib/challenges/losses";
import { marginLoss, probabilityLoss, probabilitySlope, residualLoss, type BoundaryLoss, type ProbabilityLoss, type RegressionLoss } from "../lib/demos/losses";
import { activate } from "../lib/demos/neuron";
import { leadLossReading, lineLossReading, probaLossReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "line", name: "Tirer une droite" }, { id: "class", name: "Classer avec une marge" }, { id: "proba", name: "Juger une probabilité" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  line: "Un point est à l’écart des autres. Tirez-le, ou réglez sa hauteur, et regardez les trois droites : chacune est la meilleure pour sa perte.",
  class: "Un seul point à classer. Sa marge est positive quand il est du bon côté, et d’autant plus grande qu’il est alors loin de la frontière. Déplacez-le et lisez ce qu’il coûte.",
  proba: "La bonne réponse est oui. Réglez le score du modèle, qui devient une probabilité, et comparez les pentes des deux pertes.",
};
const LINE_OPTIONS: [RegressionLoss, string][] = [["squared", "Au carré"], ["absolute", "Absolue"], ["huber", "Huber"]];
const BOUNDARY_OPTIONS: [BoundaryLoss, string][] = [["squared", "Au carré"], ["absolute", "Absolue"], ["logistic", "Logistique"], ["hinge", "Charnière"]];
const LEARN_OPTIONS: [ProbabilityLoss, string][] = [["squared", "Erreur au carré"], ["cross", "Entropie croisée"]];

const HEIGHT = "À quelle hauteur placer le point à l’écart ?";
const PLACE = "Où le placer de gauche à droite ?";
const THRESHOLD = "À partir de quel écart Huber cesse-t-il d’élever au carré ?";
const MARGIN = "Quelle est sa marge ?";
const SCORE = "Quel est le score du modèle ?";
const LINE_LOSS = "Quelle perte minimiser pour la droite ?";
const BOUNDARY_LOSS = "Quelle perte minimiser pour la frontière ?";
const LEARN_LOSS = "Sur quelle perte descendre ?";
const RATE = "Quelle taille de pas ?";

/** A number with a fixed count of decimals, written the French way; what rounds to nothing has no sign. */
const fixed = (v: number, digits: number) => {
  const text = v.toFixed(digits);
  return (Number(text) === 0 ? text.replace("-", "") : text).replace(".", ",").replace("-", "−");
};
/** At most two decimals, without trailing zeros. */
const short = (v: number) => String(Math.round(v * 100) / 100).replace(".", ",").replace("-", "−");
const percent = (p: number) => `${fixed(p * 100, p < 0.01 ? 3 : 1)} %`;
const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** The five answers of the hand computation: the last one is far from the others. */
const ANSWERS = [1, 2, 3, 4, 100];
const MEAN = ANSWERS.reduce((t, v) => t + v, 0) / ANSWERS.length;
const MEDIAN = 3;
const HAND: [string, RegressionLoss][] = [["somme des écarts au carré", "squared"], ["somme des écarts absolus", "absolute"], ["somme de Huber, seuil 1", "huber"]];
const spent = (loss: RegressionLoss, c: number) => String(ANSWERS.reduce((t, v) => t + residualLoss(loss, v - c, 1), 0));

const WHICH: [situation: string, loss: string, aim: string][] = [
  ["Une réponse chiffrée, sans valeurs aberrantes", "au carré", "la moyenne de y sachant x"],
  ["Quelques réponses aberrantes", "absolue", "la médiane de y sachant x"],
  ["Un bruit ordinaire et quelques écarts énormes", "Huber", "un compromis, réglé par son seuil"],
  ["Deux classes, et l’on veut des probabilités", "entropie croisée (log-loss)", "la probabilité de chaque classe"],
  ["Deux classes, seule la frontière compte", "charnière (SVM)", "une marge d’au moins 1"],
  ["Une erreur coûte plus cher que l’autre", "la même, pondérée", "moins d’erreurs du côté cher"],
  ["Juger le modèle à la fin", "0/1, soit le taux d’erreur", "rien à descendre : sa pente est nulle presque partout"],
];

/** The picture of a broken loss. */
function Challenged({ challenge, knobs }: { challenge: LossChallenge; knobs: LossKnobs }): JSX.Element {
  if (challenge.id === "lone") {
    const run = lineRun(LONE, knobs.delta);
    return (
      <>
        <LinesPlot points={run.points} label="Les observations, la droite choisie et celle des autres points"
          lines={[{ line: run.others, colour: MUTED, dashed: true, thin: true }, { line: run.lines[knobs.line], colour: LINE_COLORS[knobs.line] }]} />
        <Legend entries={[[LINE_COLORS[knobs.line], "droite choisie"], [MUTED, "droite des autres points"]]} />
      </>
    );
  }
  if (challenge.id === "far") {
    return (
      <>
        <BoundaryPlot run={boundaryRun(knobs.boundary, true)} before={boundaryRun("squared", false).threshold}
          label="Les deux classes, le score ajusté et la frontière" />
        <Legend entries={[[SKY, "classe +1"], [CORAL, "classe −1"], [TEXT, "score ajusté"], [AMBER, "frontière"], [MUTED, "frontière au carré sans le groupe"]]} />
        <p className="muted small-text">Chaque point est à la hauteur de sa réponse, +1 ou −1. La classe prédite change là où le score vaut 0 ; les points mal classés ont un contour marqué.</p>
      </>
    );
  }
  return <StepsTrace probabilities={stepsRun(knobs.learn, knobs.rate).probabilities} colour={PROBABILITY_COLORS[knobs.learn]} label="La probabilité après chaque pas de descente" />;
}

export default function Losses(): JSX.Element {
  useDocumentTitle("Atlas — Fonctions de perte");

  const [part, setPart] = useState<Part>("line");
  const [point, setPoint] = useState(OPENING.point);
  const [delta, setDelta] = useState(OPENING.delta);
  const [m, setM] = useState(OPENING.margin);
  const [z, setZ] = useState(OPENING.z);
  const [broken, setBroken] = useState(() => untouched(LOSS_CHALLENGES));
  const held = useRef(false);

  const run = useMemo(() => lineRun(point, delta), [point, delta]);
  const miss = missOf(point);
  const p = activate("sigmoid", z);

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      const [px, py] = svgPoint(event.currentTarget, event);
      if (Math.hypot(cx(point.x) - px, cy(point.y) - py) > 24) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      held.current = true;
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      if (!held.current) return;
      const [px, py] = svgPoint(event.currentTarget, event);
      const hundredth = (v: number) => Math.round(v * 100) / 100;
      setPoint({ x: hundredth(clamp(dataX(px), -1, 1)), y: hundredth(clamp(dataY(py), -2, 2)) });
    },
    onPointerUp: () => {
      held.current = false;
    },
  };

  const result = () => {
    if (part === "line") {
      return (
        <ResultCard wide headline={["Pente, perte au carré", fixed(run.lines.squared.b, 2)]} reading={lineLossReading({ ...run.shift, miss })}
          figures={[["Pente, perte absolue", fixed(run.lines.absolute.b, 2)], ["Pente, perte de Huber", fixed(run.lines.huber.b, 2)], ["Pente sans le point à l’écart", fixed(run.others.b, 2)]]} />
      );
    }
    if (part === "class") {
      return (
        <ResultCard wide headline={["Marge du point", fixed(m, 1)]} reading={leadLossReading(m)}
          figures={[["0/1", String(marginLoss("zeroOne", m))], ["Logistique", fixed(marginLoss("logistic", m), 3)], ["Charnière", fixed(marginLoss("hinge", m), 3)], ["Au carré", fixed(marginLoss("squared", m), 3)]]} />
      );
    }
    const slopes = { cross: probabilitySlope("cross", z), squared: probabilitySlope("squared", z) };
    return (
      <ResultCard wide headline={["Probabilité donnée à la bonne réponse", percent(p)]} reading={probaLossReading({ p, cross: -slopes.cross, squared: -slopes.squared })}
        figures={[["Perte, entropie croisée", fixed(probabilityLoss("cross", z), 3)], ["Perte, erreur au carré", fixed(probabilityLoss("squared", z), 3)],
          ["Pente, entropie croisée", fixed(slopes.cross, 4)], ["Pente, erreur au carré", fixed(slopes.squared, 4)]]} />
    );
  };

  const chart = () => {
    if (part === "line") {
      return (
        <>
          <p className="hint">Tirez le point cerclé dans les deux directions, ou utilisez les réglages.</p>
          <LinesPlot points={run.points} handlers={handlers} label="Les observations et les trois droites, une par perte"
            lines={[{ line: run.lines.squared, colour: LINE_COLORS.squared }, { line: run.lines.absolute, colour: LINE_COLORS.absolute }, { line: run.lines.huber, colour: LINE_COLORS.huber, dashed: true }]} />
          <Legend entries={[[LINE_COLORS.squared, "au carré"], [LINE_COLORS.absolute, "absolue"], [LINE_COLORS.huber, "Huber"]]} />
          <ResidualCurves miss={miss} delta={delta} label="Le coût d’un écart selon les trois pertes" />
          <p className="muted small-text">Ce que chaque perte fait payer pour un écart. Le trait marque celui du point à la droite des autres : plus rester là coûte cher, plus la droite s’en rapproche.</p>
        </>
      );
    }
    if (part === "class") {
      return (
        <>
          <MarginCurves m={m} onPick={(v) => setM(Math.round(clamp(v, -2, 3) * 10) / 10)} label="Les quatre pertes selon la marge du point" />
          <Legend entries={[[MARGIN_COLORS.zeroOne, "0/1"], [MARGIN_COLORS.logistic, "logistique"], [MARGIN_COLORS.hinge, "charnière"], [MARGIN_COLORS.squared, "au carré"]]} />
          <p className="muted small-text">La marge est le score du modèle multiplié par la bonne réponse, +1 ou −1. Cliquez ou faites glisser sur le graphique pour déplacer le point.</p>
        </>
      );
    }
    return (
      <>
        <ProbabilityCurves z={z} label="Les deux pertes selon le score, et leurs tangentes" />
        <Legend entries={[[PROBABILITY_COLORS.cross, "entropie croisée"], [PROBABILITY_COLORS.squared, "erreur au carré"], [AMBER, "tangentes"]]} />
        <p className="muted small-text">La probabilité vaut σ(z) = 1 / (1 + e<sup>−z</sup>), l’entropie croisée −ln σ(z), l’erreur au carré (1 − σ(z))². Plus une tangente est couchée, moins le modèle est corrigé.</p>
      </>
    );
  };

  const controls = () => {
    if (part === "line") {
      return (
        <>
          <Slider question={HEIGHT} value={point.y} output={fixed(point.y, 2)} min={-2} max={2} step={0.01} ends={["−2", "2"]} onChange={(y) => setPoint({ ...point, y })} />
          <Slider question={PLACE} value={point.x} output={fixed(point.x, 2)} min={-1} max={1} step={0.01} ends={["à gauche", "à droite"]} onChange={(x) => setPoint({ ...point, x })} />
          <Slider question={THRESHOLD} value={THRESHOLDS.indexOf(delta)} output={short(delta)} min={0} max={THRESHOLDS.length - 1} ends={["presque absolue", "presque au carré"]} onChange={(i) => setDelta(THRESHOLDS[i])} />
          <button type="button" className="btn small" onClick={() => { setPoint(OPENING.point); setDelta(OPENING.delta); }}>Réinitialiser</button>
        </>
      );
    }
    if (part === "class") return <Slider question={MARGIN} value={m} output={fixed(m, 1)} min={-2} max={3} step={0.1} ends={["très faux", "très juste"]} onChange={(v) => setM(Math.round(v * 10) / 10)} />;
    return <Slider question={SCORE} value={z} output={fixed(z, 1)} min={-8} max={8} step={0.5} ends={["sûr que non", "sûr que oui"]} onChange={setZ} />;
  };

  const heldDown = residualLoss("huber", miss, delta);

  return (
    <ThreeMoments to="/fonctions-de-perte" title="Fonctions de perte"
      lead="Ce que coûte une erreur : changez ce prix, et le modèle choisi change avec lui."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={LOSS_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            if (challenge.id === "lone") {
              return (
                <>
                  <Choice question={LINE_LOSS} value={knobs.line} options={LINE_OPTIONS} onChange={(line) => set({ line })} />
                  {knobs.line === "huber" && <Slider question={THRESHOLD} value={THRESHOLDS.indexOf(knobs.delta)} output={short(knobs.delta)} min={0} max={THRESHOLDS.length - 1} ends={["bas", "haut"]} onChange={(i) => set({ delta: THRESHOLDS[i] })} />}
                </>
              );
            }
            if (challenge.id === "far") return <Choice question={BOUNDARY_LOSS} value={knobs.boundary} options={BOUNDARY_OPTIONS} onChange={(boundary) => set({ boundary })} />;
            return (
              <>
                <Choice question={LEARN_LOSS} value={knobs.learn} options={LEARN_OPTIONS} onChange={(learn) => set({ learn })} />
                <Slider question={RATE} value={RATES.indexOf(knobs.rate)} output={short(knobs.rate)} min={0} max={RATES.length - 1} ends={["petit", "très grand"]} onChange={(i) => set({ rate: RATES[i] })} />
              </>
            );
          }} />
      )}
      course={() => (
        <CourseSheet
          retain={[
            "La perte dit ce que coûte une erreur ; apprendre, c’est chercher les réglages qui la rendent la plus petite en moyenne.",
            "Au carré, on vise la moyenne ; en valeur absolue, la médiane ; Huber fait le pont entre les deux.",
            "Pour classer, la logistique et la charnière ne demandent presque rien aux points bien classés et loin de la frontière ; le carré, si.",
            "Derrière une sigmoïde, l’entropie croisée garde une pente forte quand le modèle se trompe.",
          ]}
          source={<>Source : Introduction to Machine Learning, séances 1 (la perte et le risque empirique) et 2 (moindres carrés, vraisemblance), puis séance 5 (sigmoïde et log-loss). La perte absolue, celle de Huber, la marge et ses pertes 0/1, charnière et au carré, la comparaison des pentes et les trois défis vont au-delà des diapositives. Points choisis pour la fiche, calculs en JavaScript dans votre navigateur. Voir aussi{" "}
            <Link to="/regression-lineaire">la régression linéaire</Link> · <Link to="/svm">les vecteurs de support</Link> · <Link to="/neurone">un neurone seul</Link></>}>
          <section>
            <h2>L'idée en mots simples</h2>
            <p>Un barème de correction : il dit combien de points coûte chaque faute. L’élève qui le connaît ne s’y prend pas de la même façon selon qu’une grosse faute compte double ou cent fois plus qu’une petite.</p>
            <p>Un modèle fait de même : on lui donne une perte L(y, ŷ), jamais négative, et il cherche les réglages dont la moyenne sur les observations, le risque empirique (1/n) Σ L, est la plus petite.</p>
          </section>
          <section>
            <h2>La formule, en direct</h2>
            <div className="formula panel">
              <Term expr={<>r = y − ŷ</>} name="l’écart du point à la droite des autres" value={fixed(miss, 2)} color={SKY} />
              <span>,</span>
              <Term expr={<>r²</>} name="son coût au carré" value={fixed(residualLoss("squared", miss, delta), 2)} color={CORAL} />
              <span>,</span>
              <Term expr={<>|r|</>} name="son coût en valeur absolue" value={fixed(residualLoss("absolute", miss, delta), 2)} color={MINT} />
              <span>,</span>
              <Term expr={<>H(r)</>} name={`son coût selon Huber, seuil ${short(delta)}`} value={fixed(heldDown, 2)} color={AMBER} />
            </div>
            <p>Huber vaut r² tant que |r| ne dépasse pas son seuil δ, puis δ (2|r| − δ) : une droite qui prolonge la courbe sans cassure. Beaucoup l’écrivent divisée par deux, ce qui choisit la même droite.</p>
            <p>Pour classer, avec y = +1 ou −1 et un score s, tout se lit sur la marge m = y · s : charnière max(0, 1 − m), logistique ln(1 + e<sup>−m</sup>), au carré (1 − m)².</p>
          </section>
          <section>
            <h2>Quelle perte choisir, et quand</h2>
            <div className="panel hand">
              <table className="fit words" aria-label="Quelle perte choisir, et quand">
                <thead><tr><th scope="col">situation</th><th scope="col">perte</th><th scope="col">ce que le modèle vise</th></tr></thead>
                <tbody>{WHICH.map(([situation, loss, aim]) => <tr key={situation}><th scope="row">{situation}</th><td>{loss}</td><td>{aim}</td></tr>)}</tbody>
              </table>
            </div>
            <p>La séance 1 le dit de la perte au carré : la meilleure réponse possible est alors la moyenne de y sachant x. Et la question à se poser d’abord est celle du métier : quelles erreurs coûtent cher ? Voir <Link to="/precision-rappel">précision, rappel et F1</Link>.</p>
          </section>
          <section>
            <h2>Refaire le calcul à la main</h2>
            <p>Il faut donner une seule réponse pour cinq valeurs : 1, 2, 3, 4 et 100. Leur moyenne vaut {MEAN}, leur médiane {MEDIAN}.</p>
            <div className="panel hand">
              <table className="fit" aria-label="Une seule réponse pour 1, 2, 3, 4 et 100">
                <thead><tr><th scope="col">ce que l’on paie</th><th scope="col">en répondant {MEAN}</th><th scope="col">en répondant {MEDIAN}</th></tr></thead>
                <tbody>
                  {HAND.map(([name, loss]) => <tr key={loss}><th scope="row">{name}</th><td className="whole">{spent(loss, MEAN)}</td><td className="whole">{spent(loss, MEDIAN)}</td></tr>)}
                </tbody>
              </table>
            </div>
            <p>Au carré, la moyenne gagne : elle accepte de manquer tout le monde pour se rapprocher de 100. En valeur absolue comme avec Huber, la médiane gagne largement.</p>
          </section>
          <section>
            <h2>Les pièges</h2>
            <p>La perte 0/1 est celle qu’on compte à la fin, mais sa pente est nulle presque partout : on ne peut pas la descendre.</p>
            <p>Deux pertes différentes ne se comparent pas par leurs valeurs : pour départager deux modèles, mesurez-les avec la même.</p>
            <p>La perte absolue et celle de Huber protègent d’une réponse aberrante, pas d’un point isolé loin des autres en x : celui-là peut encore emporter la droite.</p>
            <p>L’entropie croisée n’a pas de plafond : une seule réponse sûre et fausse peut peser plus que toutes les autres dans la moyenne.</p>
            <p>L’erreur au carré sur une probabilité, le score de Brier, reste une bonne note pour juger un modèle. C’est pour apprendre derrière une sigmoïde qu’elle gêne.</p>
          </section>
        </CourseSheet>
      )} />
  );
}
