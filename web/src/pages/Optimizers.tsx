import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { BowlPlot, LogLines, type Trail } from "../components/lab/descentCharts";
import { Legend } from "../components/lab/lossCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import {
  gapText, NOISY_ETAS, noiseRun, OPTIM_CHALLENGES, QUIET_GAP, slowRun, stepsText, valleyRun, type OptimChallenge, type OptimKnobs,
} from "../lib/challenges/optimizers";
import { eigen } from "../lib/demos/descent";
import {
  away, courseStep, EPOCHS, ETAS, HORIZON, LATE, latest, MUS, NEAR, noisy, settled, slopeAt, stepper, tuned, tunedBoth, tunedNoise, uneven, valley, walk, type Optimizer,
} from "../lib/demos/optimizers";
import { num } from "../lib/format";
import { LANG, tr } from "../lib/i18n";
import { momentumReading, noiseReading, unevenReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [
  { id: "keep", name: tr("Prendre du momentum", "Picking up momentum") },
  { id: "uneven", name: tr("Des pentes inégales", "Uneven slopes") },
  { id: "batch", name: tr("Dans le bruit", "In the noise") },
] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  keep: tr("La vallée du cours : deux variables dont vous réglez la corrélation. Gardez une part de la vitesse d’un pas à l’autre, et comparez avec la descente sans momentum.", "The course’s valley: two variables whose correlation you set. Keep a share of the speed from one step to the next, and compare with the descent without momentum."),
  uneven: tr("Un réglage reçoit des pentes bien plus fortes que l’autre. Creusez l’écart, et voyez qui arrive encore.", "One parameter gets much steeper slopes than the other. Widen the gap, and see who still gets there."),
  batch: tr("La pente n’est plus calculée sur les 400 points, mais sur quelques-uns à la fois. Comparez les trois optimiseurs dans ce bruit, chacun à son meilleur pas.", "The slope is no longer computed on all 400 points, but on a few at a time. Compare the three optimizers in this noise, each at its best step."),
};

const VALLEY = tr("Les variables sont-elles corrélées ?", "Are the variables correlated?");
const KEEP = tr("Quelle part de vitesse garder ?", "How much speed to keep?");
const RATIO = tr("Quel écart entre les deux pentes ?", "What gap between the two slopes?");
const BATCH = tr("Combien d’exemples par pas ?", "How many examples per step?");
const DECAY = tr("Le pas décroît-il au fil des époques ?", "Does the step shrink over the epochs?");
const SIZE = tr("Quelle taille de pas ?", "What step size?");

const RHOS = [0, 0.5, 0.9, 0.95, 0.99];
const RATIOS = [1, 3, 10, 30, 100, 300, 1000];
const OPENING = { rho: 0.95, mu: 0.5, ratio: 100, batch: 1, decay: false };
const MU = 0.9;

const KINDS: Optimizer[] = ["sgd", "momentum", "adam"];
const NAMES: Record<Optimizer, string> = { sgd: tr("descente simple", "plain descent"), momentum: tr("momentum 0,9", "momentum 0.9"), adam: "Adam" };
const LABELS: Record<Optimizer, string> = { sgd: tr("Descente simple", "Plain descent"), momentum: tr("Momentum 0,9", "Momentum 0.9"), adam: "Adam" };
const COLORS: Record<Optimizer, string> = { sgd: SKY, momentum: CORAL, adam: AMBER };
const LEGEND = KINDS.map((kind): [string, string] => [COLORS[kind], NAMES[kind]]);

/** A formula kept on one line. */
const Whole = ({ children }: { children: string }) => <span style={{ whiteSpace: "nowrap" }}>{children}</span>;

/** A setting without needless zeros. */
const point = (text: string) => (LANG === "en" ? text : text.replace(".", ","));
const plain = (v: number) => point(String(Number(v.toPrecision(3))));

/** L(θ) = (θ − 3)², two steps from nothing with each optimiser. */
const byHand = (kind: Optimizer) => {
  const next = stepper(kind, 0.1, MU);
  const first = next([0], [-6])[0];
  return [first, next([first], [2 * (first - 3)])[0]];
};

const WHICH: [situation: string, choice: string, why: string][] = [
  [tr("Un bol bien rond", "A nicely round bowl"), tr("la descente simple", "plain descent"), tr("un seul réglage à choisir, et elle va droit au but", "a single setting to choose, and it goes straight to the goal")],
  [tr("Une vallée longue et étroite", "A long, narrow valley"), tr("le momentum, μ réglé", "momentum, with μ tuned"), tr("les allers-retours se compensent, la direction plate avance", "the back-and-forth cancels out, the flat direction moves forward")],
  [tr("Des pentes très inégales d’un réglage à l’autre", "Very uneven slopes from one parameter to the other"), "Adam", tr("chaque réglage avance à sa foulée ; moins net si la vallée est en biais", "each parameter moves at its own stride; less clear-cut if the valley is slanted")],
  [tr("Un réseau de neurones, pour commencer", "A neural network, to start with"), "Adam", tr("l’usage, avec peu d’essais à faire sur le pas", "the usual choice, with few trials to run on the step")],
  [tr("Des mini-lots, et un résultat précis", "Mini-batches, and a precise result"), tr("l’un des trois, avec un pas qui décroît", "any of the three, with a shrinking step"), tr("à pas constant, le bruit ne s’éteint pas ; il faut alors partir de plus haut", "with a constant step, the noise does not die out; you then have to start from higher up")],
  [tr("Des variables d’échelles très différentes", "Features on very different scales"), tr("d’abord les standardiser", "standardize them first"), tr("corriger la vallée vaut mieux que la subir", "fixing the valley beats putting up with it")],
];

const bowl = (rho: number, trails: Trail[]) => {
  const surface = valley(rho);
  // The first steps of the momentum climb above the frame of the descent fiche.
  return <BowlPlot design={surface} axes={eigen(surface.A)} trails={trails} top={3.2} />;
};

/** The picture of a broken optimiser. */
function Challenged({ challenge, knobs }: { challenge: OptimChallenge; knobs: OptimKnobs }): JSX.Element {
  if (challenge.id === "much") {
    return (
      <>
        {bowl(0.9, [{ name: "sans momentum", points: valleyRun({ ...knobs, mu: 0 }).path, color: MUTED, width: 2 }, { name: "avec", points: valleyRun(knobs).path, color: CORAL }])}
        <Legend entries={[[CORAL, tr("avec momentum", "with momentum")], [MUTED, tr("sans momentum", "without momentum")], [TEXT, tr("départ, et solution à l’étoile", "start, and solution at the star")]]} />
      </>
    );
  }
  if (challenge.id === "slow") {
    return (
      <>
        {bowl(0.5, [{ name: "Adam", points: slowRun(knobs.eta).path, color: AMBER, dots: false }])}
        <Legend entries={[[AMBER, tr(`les ${HORIZON} pas d’Adam`, `Adam’s ${HORIZON} steps`)], [TEXT, tr("départ, et solution à l’étoile", "start, and solution at the star")]]} />
      </>
    );
  }
  const broken = OPTIM_CHALLENGES.find((c) => c.id === "noise")!.broken;
  return (
    <>
      <LogLines xName={tr("époque", "epoch")} span={EPOCHS} goal={QUIET_GAP} label={tr("L’écart au minimum après chaque époque", "The gap to the minimum after each epoch")}
        series={[{ name: "sans", color: SKY, values: noiseRun({ ...broken, mu: 0 }), dashed: true }, { name: "choisi", color: CORAL, values: noiseRun(knobs) }]} />
      <Legend entries={[[CORAL, tr("vos réglages", "your settings")], [SKY, tr("sans momentum, au pas de départ", "without momentum, at the starting step")]]} />
    </>
  );
}

export default function Optimizers(): JSX.Element {
  useDocumentTitle(tr("Atlas — Optimiseurs", "Atlas — Optimizers"));

  const [part, setPart] = useState<Part>("keep");
  const [rho, setRho] = useState(OPENING.rho);
  const [mu, setMu] = useState(OPENING.mu);
  const [ratio, setRatio] = useState(OPENING.ratio);
  const [batch, setBatch] = useState(OPENING.batch);
  const [decay, setDecay] = useState(OPENING.decay);
  const [broken, setBroken] = useState(() => untouched(OPTIM_CHALLENGES));

  const keep = useMemo(() => {
    const surface = valley(rho);
    const eta = courseStep(rho);
    const [without, kept] = [0, mu].map((share) => walk(surface, "momentum", eta, share));
    return { surface, eta, without, kept, steps: settled(surface, "momentum", eta, mu), plainSteps: settled(surface, "momentum", eta, 0) };
  }, [rho, mu]);

  const apart = useMemo(() => {
    const surface = uneven(ratio);
    const [sgd, momentum, adam] = KINDS.map((kind) => tuned(surface, kind));
    return { surface, runs: { sgd, momentum, adam }, both: tunedBoth(surface) };
  }, [ratio]);

  const noise = useMemo(() => {
    const [sgd, momentum, adam] = KINDS.map((kind) => tunedNoise(kind, batch, decay));
    return { sgd, momentum, adam };
  }, [batch, decay]);

  const result = () => {
    if (part === "keep") {
      return (
        <ResultCard wide headline={[tr("Pas pour arriver, avec momentum", "Steps to get there, with momentum"), stepsText(keep.steps)]}
          reading={momentumReading({ mu, with: keep.steps, without: keep.plainSteps })}
          figures={[[tr("Sans momentum", "Without momentum"), stepsText(keep.plainSteps)], [tr("Pas η, celui du cours", "Step η, the course’s"), plain(keep.eta)], [tr("Conditionnement κ", "Condition number κ"), num((1 + rho) / (1 - rho), 1)]]} />
      );
    }
    if (part === "uneven") {
      const { sgd, momentum, adam } = apart.runs;
      return (
        <ResultCard wide headline={[tr("Adam arrive en", "Adam gets there in"), stepsText(adam.steps)]}
          reading={unevenReading({ ratio, sgd: sgd.steps, momentum: momentum.steps, adam: adam.steps, both: apart.both.steps })}
          figures={[[LABELS.sgd, stepsText(sgd.steps)], [LABELS.momentum, stepsText(momentum.steps)], [tr("Momentum, μ réglé aussi", "Momentum, μ tuned too"), stepsText(apart.both.steps)]]} />
      );
    }
    const late = { sgd: latest(noise.sgd.gaps), momentum: latest(noise.momentum.gaps), adam: latest(noise.adam.gaps) };
    const nearest = KINDS.reduce((a, b) => (late[b] < late[a] ? b : a));
    return (
      <ResultCard wide headline={[tr("Le plus petit pire écart", "The smallest worst gap"), LABELS[nearest]]} reading={noiseReading(late)}
        figures={KINDS.map((kind): [string, string] => [LABELS[kind], gapText(late[kind])])} />
    );
  };

  const chart = () => {
    if (part === "keep") {
      return (
        <>
          {bowl(rho, [{ name: "sans momentum", points: keep.without, color: SKY, width: 2 }, { name: "avec", points: keep.kept, color: CORAL }])}
          <Legend entries={[[CORAL, tr("avec momentum", "with momentum")], [SKY, tr("sans momentum", "without momentum")], [TEXT, tr("départ, et solution à l’étoile", "start, and solution at the star")]]} />
          <p className="muted small-text">{tr(<>Les deux marches partent du même point avec le même pas η, 85 % du plus grand pas stable de la descente sans momentum. Arriver, c’est avoir les deux coefficients à moins de {plain(NEAR)} de la solution, et y rester.</>,
            <>Both walks start from the same point with the same step η, 85% of the largest stable step of the descent without momentum. Getting there means having both coefficients within {plain(NEAR)} of the solution, and staying there.</>)}</p>
        </>
      );
    }
    if (part === "uneven") {
      return (
        <>
          <LogLines xName={tr("pas", "step")} span={HORIZON} goal={NEAR} label={tr("Pour chaque optimiseur, la distance à la solution au fil des pas", "For each optimizer, the distance to the solution over the steps")}
            series={KINDS.map((kind) => ({ name: kind, color: COLORS[kind], values: away(apart.surface, apart.runs[kind].path) }))} />
          <Legend entries={LEGEND} />
          <p className="muted small-text">{tr(<>La distance est celle du réglage le plus loin de sa solution. Chaque optimiseur reçoit, parmi {ETAS.length} pas de {plain(ETAS[0])} à {plain(ETAS[ETAS.length - 1])}, celui qui le fait arriver le plus tôt, vérifié jusqu’au pas {2 * HORIZON} ; le momentum garde μ = {plain(MU)} et Adam ses β habituels. « μ réglé aussi » choisit en plus μ parmi {MUS.map(plain).join(" ; ")}. Sous 10<sup>−6</sup>, les courbes restent posées sur le bas du graphique.</>,
            <>The distance is that of the parameter furthest from its solution. Each optimizer gets, among {ETAS.length} steps from {plain(ETAS[0])} to {plain(ETAS[ETAS.length - 1])}, the one that gets it there soonest, checked up to step {2 * HORIZON}; momentum keeps μ = {plain(MU)} and Adam its usual β. “μ tuned too” also picks μ among {MUS.map(plain).join(", ")}. Below 10<sup>−6</sup>, the curves lie flat along the bottom of the chart.</>)}</p>
          <p className="muted small-text">{tr(<>Chaque pente suit ici un seul réglage, ce qui convient à Adam : dans la vallée en biais de la partie 1 (ρ = 0,95), le momentum à {plain(MU)} arrive avant lui.</>,
            <>Here each slope follows a single parameter, which suits Adam: in the slanted valley of part 1 (ρ = 0.95), momentum at {plain(MU)} gets there before it.</>)}</p>
          <p className="muted small-text">{tr("La longueur du tout premier pas de chacun, sur les deux réglages. La pente du second est celle du premier multipliée par l’écart choisi.", "The length of each one’s very first step, on the two parameters. The slope of the second is that of the first multiplied by the chosen gap.")}</p>
          <div className="panel hand">
            <table className="fit" aria-label={tr("Le premier pas de chaque optimiseur", "The first step of each optimizer")}>
              <thead><tr><th scope="col">{tr("optimiseur", "optimizer")}</th><th scope="col">η</th><th scope="col">{tr("réglage 1", "parameter 1")}</th><th scope="col">{tr("réglage 2", "parameter 2")}</th></tr></thead>
              <tbody>
                {KINDS.map((kind) => {
                  const { eta, path } = apart.runs[kind];
                  return (
                    <tr key={kind}>
                      <th scope="row">{NAMES[kind]}</th><td>{plain(eta)}</td>
                      {[0, 1].map((j) => <td key={j}>{point(String(Number(Math.abs(path[1][j] - path[0][j]).toPrecision(2))))}</td>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      );
    }
    return (
      <>
        <LogLines xName={tr("époque", "epoch")} span={EPOCHS} label={tr("L’écart au minimum après chaque époque, pour les trois optimiseurs", "The gap to the minimum after each epoch, for the three optimizers")}
          series={KINDS.map((kind) => ({ name: kind, color: COLORS[kind], values: noise[kind].gaps }))} />
        <Legend entries={LEGEND} />
        <p className="muted small-text">
          {tr(<>Moindres carrés du cours sur 400 observations simulées, ρ = 0,5 ; une époque les parcourt toutes une fois. L’écart retenu est le plus grand des {LATE} dernières époques.
          Chaque optimiseur reçoit, parmi les {ETAS.length} pas, celui qui rend cet écart le plus petit ; le momentum garde μ = {plain(MU)}. Quand le pas décroît, η est celui du départ.
          Tout vient d’un seul tirage des mini-lots : un autre ordre changerait un peu les chiffres.</>,
          <>The course’s least squares on 400 simulated observations, ρ = 0.5; one epoch goes through all of them once. The gap kept is the largest of the last {LATE} epochs.
          Each optimizer gets, among the {ETAS.length} steps, the one that makes this gap smallest; momentum keeps μ = {plain(MU)}. When the step shrinks, η is the starting one.
          Everything comes from a single draw of the mini-batches: another order would change the figures a little.</>)}
        </p>
        <div className="panel hand">
          <table className="fit" aria-label={tr("Le pas retenu pour chacun", "The step kept for each")}>
            <thead><tr><th scope="col">{tr("optimiseur", "optimizer")}</th><th scope="col">{tr("η retenu", "η kept")}</th></tr></thead>
            <tbody>{KINDS.map((kind) => <tr key={kind}><th scope="row">{NAMES[kind]}</th><td>{plain(noise[kind].eta)}</td></tr>)}</tbody>
          </table>
        </div>
      </>
    );
  };

  const controls = () => {
    if (part === "keep") {
      return (
        <>
          <Slider question={VALLEY} value={RHOS.indexOf(rho)} output={`ρ = ${plain(rho)}`} min={0} max={RHOS.length - 1} ends={[tr("pas du tout", "not at all"), tr("presque identiques", "almost identical")]} onChange={(i) => setRho(RHOS[i])} />
          <Slider question={KEEP} value={mu} output={`μ = ${num(mu, 2)}`} min={0} max={0.99} step={0.01} ends={[tr("aucune", "none"), tr("presque toute", "almost all")]} onChange={setMu} />
          <button type="button" className="btn small" onClick={() => { setRho(OPENING.rho); setMu(OPENING.mu); }}>{tr("Réinitialiser", "Reset")}</button>
        </>
      );
    }
    if (part === "uneven") {
      return <Slider question={RATIO} value={RATIOS.indexOf(ratio)} output={tr(`${ratio} fois`, `${ratio} times`)} min={0} max={RATIOS.length - 1} ends={[tr("pentes égales", "equal slopes"), tr("1000 fois", "1000 times")]} onChange={(i) => setRatio(RATIOS[i])} />;
    }
    return (
      <>
        <Choice question={BATCH} value={batch} options={[[1, "1"], [8, "8"], [32, "32"]]} onChange={setBatch} />
        <Choice question={DECAY} value={decay} options={[[false, tr("Non", "No")], [true, tr("Oui", "Yes")]]} onChange={setDecay} />
      </>
    );
  };

  const hand = { sgd: byHand("sgd"), momentum: byHand("momentum"), adam: byHand("adam") };

  return (
    <ThreeMoments to="/optimiseurs" title={tr("Optimiseurs", "Optimizers")}
      lead={tr("Descendre la même pente de trois façons : sans mémoire, avec de l’élan, ou avec une foulée par réglage.", "Going down the same slope three ways: with no memory, with momentum, or with a stride per parameter.")}
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={OPTIM_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            const share = <Slider question={KEEP} value={knobs.mu} output={`μ = ${num(knobs.mu, 2)}`} min={0} max={0.99} step={0.01} ends={[tr("aucune", "none"), tr("presque toute", "almost all")]} onChange={(v) => set({ mu: v })} />;
            if (challenge.id === "much") return share;
            const sizes = challenge.id === "slow" ? ETAS : NOISY_ETAS;
            return (
              <>
                <Slider question={SIZE} value={sizes.indexOf(knobs.eta)} output={`η = ${plain(knobs.eta)}`} min={0} max={sizes.length - 1} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={(i) => set({ eta: sizes[i] })} />
                {challenge.id === "noise" && share}
              </>
            );
          }} />
      )}
      course={() => {
        const round = valley(0.95);
        const [sgd, momentum, adam] = KINDS.map((kind) => tuned(round, kind).steps);
        const adamNoise = [false, true].map((shrinking) => gapText(latest(tunedNoise("adam", 1, shrinking).gaps)));
        const constant = tunedNoise("sgd", 32, false);
        const same = latest(noisy("sgd", { batch: 32, eta: constant.eta, decay: true }));
        return (
          <CourseSheet
            retain={tr([
              "La descente simple oublie le passé ; le momentum garde sa vitesse ; Adam règle une foulée pour chaque réglage.",
              "Un peu de momentum accélère dans une vallée étroite ; trop, et le point tourne longtemps autour du minimum.",
              "Avec μ = 0,9, le momentum multiplie le pas par dix : baissez η, surtout avec des mini-lots.",
              "Le η d’Adam est à peu près la longueur d’un pas : trop petit, il lui faut des milliers de pas quand le chemin est long.",
            ], [
              "Plain descent forgets the past; momentum keeps its speed; Adam sets a stride for each parameter.",
              "A little momentum speeds things up in a narrow valley; too much, and the point circles the minimum for a long time.",
              "With μ = 0.9, momentum multiplies the step by ten: lower η, especially with mini-batches.",
              "Adam’s η is roughly the length of a step: too small, and it needs thousands of steps when the path is long.",
            ])}
            source={<>{tr("Source : Introduction to Machine Learning, séance 5 : la descente de gradient, la vallée étroite et le gradient stochastique par mini-lots. Adam y est nommé comme une version de la descente stochastique qui adapte le pas de chaque réglage, avec Kingma et Ba (2015) en référence. Le momentum (Polyak, 1964), les formules d’Adam, les comparaisons et les trois défis vont au-delà des diapositives. Surfaces et données simulées pour la fiche, calculs en JavaScript dans votre navigateur. Voir aussi",
              "Source: Introduction to Machine Learning, session 5: gradient descent, the narrow valley and stochastic gradient with mini-batches. Adam is named there as a version of stochastic descent that adapts the step of each parameter, with Kingma and Ba (2015) as a reference. Momentum (Polyak, 1964), Adam’s formulas, the comparisons and the three challenges go beyond the slides. Surfaces and data simulated for the entry, computed in JavaScript in your browser. See also")}{" "}
              <Link to="/descente-de-gradient">{tr("la descente de gradient", "gradient descent")}</Link> · <Link to="/reseau-de-neurones">{tr("le réseau de neurones", "the neural network")}</Link> · <Link to="/fonctions-de-perte">{tr("les fonctions de perte", "loss functions")}</Link></>}>
            <section>
              <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
              <p>{tr("On descend une vallée dans le brouillard, en ne sentant que la pente sous ses pieds. La descente simple fait un pas proportionnel à cette pente, et oublie tout.", "You walk down a valley in the fog, feeling only the slope under your feet. Plain descent takes a step proportional to that slope, and forgets everything.")}</p>
              <p>{tr("Le momentum garde une part de sa vitesse, comme une bille qui roule : ce qui pousse toujours dans le même sens s’accumule, ce qui change de sens se compense.", "Momentum keeps a share of its speed, like a rolling marble: what always pushes the same way builds up, what changes direction cancels out.")}</p>
              <p>{tr("Adam donne à chaque réglage sa propre foulée : il divise la pente récente par sa taille habituelle, si bien qu’une pente énorme et une pente minuscule font avancer à peu près autant.", "Adam gives each parameter its own stride: it divides the recent slope by its usual size, so that a huge slope and a tiny one move you about the same amount.")}</p>
            </section>
            <section>
              <h2>{tr("La formule, en direct", "The formula, live")}</h2>
              <p>{tr("La pente g au départ de la vallée, avec les réglages de la partie « Prendre du momentum ».", "The slope g at the start of the valley, with the settings of the “Picking up momentum” part.")}</p>
              <div className="formula panel">
                <Term expr={<>g<sub>1</sub></>} name={tr("la pente au départ, sur le premier coefficient", "the slope at the start, on the first coefficient")} value={num(slopeAt(keep.surface, keep.surface.start)[0], 2)} color={SKY} />
                <span>,</span>
                <Term expr={<>η</>} name={tr("la taille du pas", "the step size")} value={plain(keep.eta)} color={AMBER} />
                <span>,</span>
                <Term expr={<>μ</>} name={tr("la part de vitesse gardée", "the share of speed kept")} value={plain(mu)} color={CORAL} />
                <span>,</span>
                <Term expr={<>η / (1 − μ)</>} name={tr("le pas effectif, quand la pente ne change pas", "the effective step, when the slope does not change")} value={plain(keep.eta / (1 - mu))} color={TEXT} />
              </div>
              <p>{tr("Descente simple : θ ← θ − η g.", "Plain descent: θ ← θ − η g.")}</p>
              <p>{tr("Momentum : v ← μ v + g, puis θ ← θ − η v. Si la pente reste la même, v grandit jusqu’à g / (1 − μ).", "Momentum: v ← μ v + g, then θ ← θ − η v. If the slope stays the same, v grows up to g / (1 − μ).")}</p>
              <p>{tr(<>Adam : <Whole>m ← β₁ m + (1 − β₁) g</Whole> et <Whole>s ← β₂ s + (1 − β₂) g²</Whole>, puis <Whole>θ ← θ − η m̂ / (√ŝ + ε)</Whole>, avec <Whole>m̂ = m / (1 − β₁ᵗ)</Whole> et <Whole>ŝ = s / (1 − β₂ᵗ)</Whole> après t pas.</>,
                <>Adam: <Whole>m ← β₁ m + (1 − β₁) g</Whole> and <Whole>s ← β₂ s + (1 − β₂) g²</Whole>, then <Whole>θ ← θ − η m̂ / (√ŝ + ε)</Whole>, with <Whole>m̂ = m / (1 − β₁ᵗ)</Whole> and <Whole>ŝ = s / (1 − β₂ᵗ)</Whole> after t steps.</>)}</p>
              <p className="muted small-text">{tr("θ désigne les réglages du modèle. Les β₁ = 0,9 et β₂ = 0,999 d’Adam sont deux parts de mémoire fixées, sans rapport avec les coefficients d’une régression ; ε = 10⁻⁸ évite de diviser par zéro.", "θ stands for the model’s parameters. Adam’s β₁ = 0.9 and β₂ = 0.999 are two fixed shares of memory, unrelated to a regression’s coefficients; ε = 10⁻⁸ avoids dividing by zero.")}</p>
            </section>
            <section>
              <h2>{tr("Quel optimiseur choisir, et quand", "Which optimizer to choose, and when")}</h2>
              <div className="panel hand">
                <table className="fit words" aria-label={tr("Quel optimiseur choisir, et quand", "Which optimizer to choose, and when")}>
                  <thead><tr><th scope="col">{tr("situation", "situation")}</th><th scope="col">{tr("choix", "choice")}</th><th scope="col">{tr("pourquoi", "why")}</th></tr></thead>
                  <tbody>{WHICH.map(([situation, choice, why]) => <tr key={situation}><th scope="row">{situation}</th><td>{choice}</td><td>{why}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section>
              <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
              <p>{tr("On cherche le minimum de (θ − 3)², de pente 2 (θ − 3), en partant de θ = 0 avec η = 0,1.", "We look for the minimum of (θ − 3)², with slope 2 (θ − 3), starting from θ = 0 with η = 0.1.")}</p>
              <div className="panel hand">
                <table className="fit" aria-label={tr("Deux pas à la main sur (θ − 3)²", "Two steps by hand on (θ − 3)²")}>
                  <thead><tr><th scope="col">{tr("optimiseur", "optimizer")}</th><th scope="col">{tr("θ après 1 pas", "θ after 1 step")}</th><th scope="col">{tr("θ après 2 pas", "θ after 2 steps")}</th></tr></thead>
                  <tbody>{KINDS.map((kind) => <tr key={kind}><th scope="row">{NAMES[kind]}</th>{hand[kind].map((v, i) => <td key={i}>{num(v)}</td>)}</tr>)}</tbody>
                </table>
              </div>
              <p>{tr("La pente au départ vaut −6, puis −4,8 après un pas de la descente simple. Le momentum ajoute à cette nouvelle pente 0,9 fois l’ancienne : 0,9 × (−6) − 4,8 = −10,2.", "The slope at the start is −6, then −4.8 after one step of plain descent. Momentum adds to this new slope 0.9 times the old one: 0.9 × (−6) − 4.8 = −10.2.")}</p>
              <p>{tr("Au premier pas d’Adam, m̂ = g et ŝ = g² : il avance donc de η × g / |g|, soit η = 0,1, que la pente vaille 6 ou 6 000.", "At Adam’s first step, m̂ = g and ŝ = g²: it therefore moves by η × g / |g|, that is η = 0.1, whether the slope is 6 or 6,000.")}</p>
            </section>
            <section>
              <h2>{tr("Les pièges", "Pitfalls")}</h2>
              <p>{tr(<>Aucun n’est toujours le meilleur : sur le bol rond de la fiche, la descente simple bien réglée arrive en {tuned(uneven(1), "sgd").steps} pas, Adam en {tuned(uneven(1), "adam").steps}.</>,
                <>None is always the best: on the entry’s round bowl, a well-tuned plain descent gets there in {tuned(uneven(1), "sgd").steps} steps, Adam in {tuned(uneven(1), "adam").steps}.</>)}</p>
              <p>{tr(<>L’avance d’Adam sur des pentes inégales dépend de leur orientation. Sur la vallée en biais du cours (ρ = 0,95), chacun à son meilleur pas : descente simple {sgd} pas, momentum à {plain(MU)} {momentum}, Adam {adam}, et {tunedBoth(round).steps} si l’on règle aussi μ.</>,
                <>Adam’s lead on uneven slopes depends on their orientation. On the course’s slanted valley (ρ = 0.95), each at its best step: plain descent {sgd} steps, momentum at {plain(MU)} {momentum}, Adam {adam}, and {tunedBoth(round).steps} if μ is tuned too.</>)}</p>
              <p>{tr("Ajouter du momentum sans toucher au pas revient à le multiplier : sur une vallée calculée sans bruit cela peut aider, avec un exemple par pas cela peut tout faire exploser.", "Adding momentum without touching the step amounts to multiplying it: on a valley computed without noise this can help, with one example per step it can blow everything up.")}</p>
              <p>{tr(<>Adam n’éteint pas le bruit : avec un exemple par pas, chacun à son meilleur départ, son pire écart passe de {adamNoise[0]} à {adamNoise[1]} quand le pas décroît. Le résumé de la séance 5 propose un pas décroissant « ou Adam » : dans cette simulation, Adam gagne lui aussi à voir son pas décroître.</>,
                <>Adam does not switch the noise off: with one example per step, each at its best start, its worst gap goes from {adamNoise[0]} to {adamNoise[1]} when the step shrinks. The session 5 summary suggests a decreasing step “or Adam”: in this simulation, Adam also gains from having its step shrink.</>)}</p>
              <p>{tr(<>Faire décroître le pas oblige à revoir son départ. Avec 32 exemples par pas, au pire des {LATE} dernières époques, la descente simple reste à {gapText(latest(constant.gaps))} à pas constant, à {gapText(same)} si ce même pas décroît, et descend à {gapText(latest(tunedNoise("sgd", 32, true).gaps))} s’il décroît en partant de plus haut.</>,
                <>Shrinking the step means revisiting its starting value. With 32 examples per step, at the worst of the last {LATE} epochs, plain descent stays at {gapText(latest(constant.gaps))} with a constant step, at {gapText(same)} if that same step shrinks, and drops to {gapText(latest(tunedNoise("sgd", 32, true).gaps))} if it shrinks starting from higher up.</>)}</p>
              <p>{tr("Comparer deux optimiseurs avec le même η n’a pas de sens : chacun a le sien. Et sur un réseau, dont la perte a plusieurs vallées, comparez-les sur un échantillon de validation, avec plusieurs graines.", "Comparing two optimizers with the same η makes no sense: each has its own. And on a network, whose loss has several valleys, compare them on a validation sample, with several seeds.")}</p>
            </section>
          </CourseSheet>
        );
      }} />
  );
}
