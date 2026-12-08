import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { gapText, NOISY_ETAS, OPTIM_CHALLENGES, stepsText } from "../lib/challenges/optimizers";
import { courseStep, ETAS, HORIZON, LATE, latest, MUS, settled, tuned, tunedBoth, tunedNoise, uneven, valley } from "../lib/demos/optimizers";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { momentumReading, noiseReading, unevenReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { OptimizersLesson } from "./optimizers/Lesson";
import { OptimizersMemo } from "./optimizers/Memo";
import { ASK, KINDS, LABELS, MU, NAMES, OPENING, PARTS, type Part, plain, point } from "./optimizers/settings";
import { Batches, Challenged, Gap, Noise, Rho, Share, Size, Unevenness, Valley } from "./optimizers/views";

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
    const eta = courseStep(rho);
    return { eta, steps: settled(valley(rho), "momentum", eta, mu), plainSteps: settled(valley(rho), "momentum", eta, 0) };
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
    if (part === "keep") return <Valley rho={rho} mu={mu} note />;
    if (part === "uneven") {
      return (
        <>
          <Unevenness surface={apart.surface} paths={{ sgd: apart.runs.sgd.path, momentum: apart.runs.momentum.path, adam: apart.runs.adam.path }} />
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
        <Noise gaps={{ sgd: noise.sgd.gaps, momentum: noise.momentum.gaps, adam: noise.adam.gaps }} />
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
          <Rho rho={rho} onChange={setRho} />
          <Share mu={mu} onChange={setMu} />
          <button type="button" className="btn small" onClick={() => { setRho(OPENING.rho); setMu(OPENING.mu); }}>{tr("Réinitialiser", "Reset")}</button>
        </>
      );
    }
    if (part === "uneven") return <Gap ratio={ratio} onChange={setRatio} />;
    return <Batches batch={batch} decay={decay} onBatch={setBatch} onDecay={setDecay} />;
  };

  return (
    <FicheLayers to="/optimiseurs" title={tr("Optimiseurs", "Optimizers")} minutes={20}
      lead={tr("Descendre la même pente de trois façons : sans mémoire, avec de l’élan, ou avec une foulée par réglage.", "Going down the same slope three ways: with no memory, with momentum, or with a stride per parameter.")}
      goals={[
        tr("voir pourquoi une vallée étroite ralentit la descente simple, et ce que le momentum y change ;", "see why a narrow valley slows plain descent, and what momentum changes there;"),
        tr("savoir quand trop de momentum empêche d’arriver, et quand Adam, avec sa foulée par réglage, gagne ;", "know when too much momentum prevents arrival, and when Adam, with its stride per parameter, wins;"),
        tr("comprendre pourquoi, avec des mini-lots, un pas constant laisse du bruit et un pas qui décroît l’éteint.", "understand why, with mini-batches, a constant step leaves noise and a shrinking step dies it out."),
      ]}
      needs={[{ to: "/descente-de-gradient", name: tr("Descente de gradient", "Gradient descent") }]}
      lesson={(go) => <OptimizersLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={OPTIM_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            const share = <Share mu={knobs.mu} onChange={(v) => set({ mu: v })} />;
            if (challenge.id === "much") return share;
            const sizes = challenge.id === "slow" ? ETAS : NOISY_ETAS;
            return (
              <>
                <Size eta={knobs.eta} sizes={sizes} onChange={(eta) => set({ eta })} />
                {challenge.id === "noise" && share}
              </>
            );
          }} />
      )}
      memo={() => <OptimizersMemo />} />
  );
}
