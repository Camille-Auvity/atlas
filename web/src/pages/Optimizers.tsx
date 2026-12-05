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
import { fr } from "../lib/format";
import { momentumReading, noiseReading, unevenReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "keep", name: "Prendre du momentum" }, { id: "uneven", name: "Des pentes inégales" }, { id: "batch", name: "Dans le bruit" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  keep: "La vallée du cours : deux variables dont vous réglez la corrélation. Gardez une part de la vitesse d’un pas à l’autre, et comparez avec la descente sans momentum.",
  uneven: "Un réglage reçoit des pentes bien plus fortes que l’autre. Creusez l’écart, et voyez qui arrive encore.",
  batch: "La pente n’est plus calculée sur les 400 points, mais sur quelques-uns à la fois. Comparez les trois optimiseurs dans ce bruit, chacun à son meilleur pas.",
};

const VALLEY = "Les variables sont-elles corrélées ?";
const KEEP = "Quelle part de vitesse garder ?";
const RATIO = "Quel écart entre les deux pentes ?";
const BATCH = "Combien d’exemples par pas ?";
const DECAY = "Le pas décroît-il au fil des époques ?";
const SIZE = "Quelle taille de pas ?";

const RHOS = [0, 0.5, 0.9, 0.95, 0.99];
const RATIOS = [1, 3, 10, 30, 100, 300, 1000];
const OPENING = { rho: 0.95, mu: 0.5, ratio: 100, batch: 1, decay: false };
const MU = 0.9;

const KINDS: Optimizer[] = ["sgd", "momentum", "adam"];
const NAMES: Record<Optimizer, string> = { sgd: "descente simple", momentum: "momentum 0,9", adam: "Adam" };
const LABELS: Record<Optimizer, string> = { sgd: "Descente simple", momentum: "Momentum 0,9", adam: "Adam" };
const COLORS: Record<Optimizer, string> = { sgd: SKY, momentum: CORAL, adam: AMBER };
const LEGEND = KINDS.map((kind): [string, string] => [COLORS[kind], NAMES[kind]]);

/** A formula kept on one line. */
const Whole = ({ children }: { children: string }) => <span style={{ whiteSpace: "nowrap" }}>{children}</span>;

/** A setting without needless zeros. */
const plain = (v: number) => String(Number(v.toPrecision(3))).replace(".", ",");

/** L(θ) = (θ − 3)², two steps from nothing with each optimiser. */
const byHand = (kind: Optimizer) => {
  const next = stepper(kind, 0.1, MU);
  const first = next([0], [-6])[0];
  return [first, next([first], [2 * (first - 3)])[0]];
};

const WHICH: [situation: string, choice: string, why: string][] = [
  ["Un bol bien rond", "la descente simple", "un seul réglage à choisir, et elle va droit au but"],
  ["Une vallée longue et étroite", "le momentum, μ réglé", "les allers-retours se compensent, la direction plate avance"],
  ["Des pentes très inégales d’un réglage à l’autre", "Adam", "chaque réglage avance à sa foulée ; moins net si la vallée est en biais"],
  ["Un réseau de neurones, pour commencer", "Adam", "l’usage, avec peu d’essais à faire sur le pas"],
  ["Des mini-lots, et un résultat précis", "l’un des trois, avec un pas qui décroît", "à pas constant, le bruit ne s’éteint pas ; il faut alors partir de plus haut"],
  ["Des variables d’échelles très différentes", "d’abord les standardiser", "corriger la vallée vaut mieux que la subir"],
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
        <Legend entries={[[CORAL, "avec momentum"], [MUTED, "sans momentum"], [TEXT, "départ, et solution à l’étoile"]]} />
      </>
    );
  }
  if (challenge.id === "slow") {
    return (
      <>
        {bowl(0.5, [{ name: "Adam", points: slowRun(knobs.eta).path, color: AMBER, dots: false }])}
        <Legend entries={[[AMBER, `les ${HORIZON} pas d’Adam`], [TEXT, "départ, et solution à l’étoile"]]} />
      </>
    );
  }
  const broken = OPTIM_CHALLENGES.find((c) => c.id === "noise")!.broken;
  return (
    <>
      <LogLines xName="époque" span={EPOCHS} goal={QUIET_GAP} label="L’écart au minimum après chaque époque"
        series={[{ name: "sans", color: SKY, values: noiseRun({ ...broken, mu: 0 }), dashed: true }, { name: "choisi", color: CORAL, values: noiseRun(knobs) }]} />
      <Legend entries={[[CORAL, "vos réglages"], [SKY, "sans momentum, au pas de départ"]]} />
    </>
  );
}

export default function Optimizers(): JSX.Element {
  useDocumentTitle("Atlas — Optimiseurs");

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
        <ResultCard wide headline={["Pas pour arriver, avec momentum", stepsText(keep.steps)]}
          reading={momentumReading({ mu, with: keep.steps, without: keep.plainSteps })}
          figures={[["Sans momentum", stepsText(keep.plainSteps)], ["Pas η, celui du cours", plain(keep.eta)], ["Conditionnement κ", fr((1 + rho) / (1 - rho), 1)]]} />
      );
    }
    if (part === "uneven") {
      const { sgd, momentum, adam } = apart.runs;
      return (
        <ResultCard wide headline={["Adam arrive en", stepsText(adam.steps)]}
          reading={unevenReading({ ratio, sgd: sgd.steps, momentum: momentum.steps, adam: adam.steps, both: apart.both.steps })}
          figures={[[LABELS.sgd, stepsText(sgd.steps)], [LABELS.momentum, stepsText(momentum.steps)], ["Momentum, μ réglé aussi", stepsText(apart.both.steps)]]} />
      );
    }
    const late = { sgd: latest(noise.sgd.gaps), momentum: latest(noise.momentum.gaps), adam: latest(noise.adam.gaps) };
    const nearest = KINDS.reduce((a, b) => (late[b] < late[a] ? b : a));
    return (
      <ResultCard wide headline={["Le plus petit pire écart", LABELS[nearest]]} reading={noiseReading(late)}
        figures={KINDS.map((kind): [string, string] => [LABELS[kind], gapText(late[kind])])} />
    );
  };

  const chart = () => {
    if (part === "keep") {
      return (
        <>
          {bowl(rho, [{ name: "sans momentum", points: keep.without, color: SKY, width: 2 }, { name: "avec", points: keep.kept, color: CORAL }])}
          <Legend entries={[[CORAL, "avec momentum"], [SKY, "sans momentum"], [TEXT, "départ, et solution à l’étoile"]]} />
          <p className="muted small-text">Les deux marches partent du même point avec le même pas η, 85 % du plus grand pas stable de la descente sans momentum. Arriver, c’est avoir les deux coefficients à moins de {plain(NEAR)} de la solution, et y rester.</p>
        </>
      );
    }
    if (part === "uneven") {
      return (
        <>
          <LogLines xName="pas" span={HORIZON} goal={NEAR} label="Pour chaque optimiseur, la distance à la solution au fil des pas"
            series={KINDS.map((kind) => ({ name: kind, color: COLORS[kind], values: away(apart.surface, apart.runs[kind].path) }))} />
          <Legend entries={LEGEND} />
          <p className="muted small-text">La distance est celle du réglage le plus loin de sa solution. Chaque optimiseur reçoit, parmi {ETAS.length} pas de {plain(ETAS[0])} à {plain(ETAS[ETAS.length - 1])}, celui qui le fait arriver le plus tôt, vérifié jusqu’au pas {2 * HORIZON} ; le momentum garde μ = {plain(MU)} et Adam ses β habituels. « μ réglé aussi » choisit en plus μ parmi {MUS.map(plain).join(" ; ")}. Sous 10<sup>−6</sup>, les courbes restent posées sur le bas du graphique.</p>
          <p className="muted small-text">Chaque pente suit ici un seul réglage, ce qui convient à Adam : dans la vallée en biais de la partie 1 (ρ = 0,95), le momentum à {plain(MU)} arrive avant lui.</p>
          <p className="muted small-text">La longueur du tout premier pas de chacun, sur les deux réglages. La pente du second est celle du premier multipliée par l’écart choisi.</p>
          <div className="panel hand">
            <table className="fit" aria-label="Le premier pas de chaque optimiseur">
              <thead><tr><th scope="col">optimiseur</th><th scope="col">η</th><th scope="col">réglage 1</th><th scope="col">réglage 2</th></tr></thead>
              <tbody>
                {KINDS.map((kind) => {
                  const { eta, path } = apart.runs[kind];
                  return (
                    <tr key={kind}>
                      <th scope="row">{NAMES[kind]}</th><td>{plain(eta)}</td>
                      {[0, 1].map((j) => <td key={j}>{String(Number(Math.abs(path[1][j] - path[0][j]).toPrecision(2))).replace(".", ",")}</td>)}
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
        <LogLines xName="époque" span={EPOCHS} label="L’écart au minimum après chaque époque, pour les trois optimiseurs"
          series={KINDS.map((kind) => ({ name: kind, color: COLORS[kind], values: noise[kind].gaps }))} />
        <Legend entries={LEGEND} />
        <p className="muted small-text">
          Moindres carrés du cours sur 400 observations simulées, ρ = 0,5 ; une époque les parcourt toutes une fois. L’écart retenu est le plus grand des {LATE} dernières époques.
          Chaque optimiseur reçoit, parmi les {ETAS.length} pas, celui qui rend cet écart le plus petit ; le momentum garde μ = {plain(MU)}. Quand le pas décroît, η est celui du départ.
          Tout vient d’un seul tirage des mini-lots : un autre ordre changerait un peu les chiffres.
        </p>
        <div className="panel hand">
          <table className="fit" aria-label="Le pas retenu pour chacun">
            <thead><tr><th scope="col">optimiseur</th><th scope="col">η retenu</th></tr></thead>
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
          <Slider question={VALLEY} value={RHOS.indexOf(rho)} output={`ρ = ${plain(rho)}`} min={0} max={RHOS.length - 1} ends={["pas du tout", "presque identiques"]} onChange={(i) => setRho(RHOS[i])} />
          <Slider question={KEEP} value={mu} output={`μ = ${fr(mu, 2)}`} min={0} max={0.99} step={0.01} ends={["aucune", "presque toute"]} onChange={setMu} />
          <button type="button" className="btn small" onClick={() => { setRho(OPENING.rho); setMu(OPENING.mu); }}>Réinitialiser</button>
        </>
      );
    }
    if (part === "uneven") {
      return <Slider question={RATIO} value={RATIOS.indexOf(ratio)} output={`${ratio} fois`} min={0} max={RATIOS.length - 1} ends={["pentes égales", "1000 fois"]} onChange={(i) => setRatio(RATIOS[i])} />;
    }
    return (
      <>
        <Choice question={BATCH} value={batch} options={[[1, "1"], [8, "8"], [32, "32"]]} onChange={setBatch} />
        <Choice question={DECAY} value={decay} options={[[false, "Non"], [true, "Oui"]]} onChange={setDecay} />
      </>
    );
  };

  const hand = { sgd: byHand("sgd"), momentum: byHand("momentum"), adam: byHand("adam") };

  return (
    <ThreeMoments to="/optimiseurs" title="Optimiseurs"
      lead="Descendre la même pente de trois façons : sans mémoire, avec de l’élan, ou avec une foulée par réglage."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={OPTIM_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            const share = <Slider question={KEEP} value={knobs.mu} output={`μ = ${fr(knobs.mu, 2)}`} min={0} max={0.99} step={0.01} ends={["aucune", "presque toute"]} onChange={(v) => set({ mu: v })} />;
            if (challenge.id === "much") return share;
            const sizes = challenge.id === "slow" ? ETAS : NOISY_ETAS;
            return (
              <>
                <Slider question={SIZE} value={sizes.indexOf(knobs.eta)} output={`η = ${plain(knobs.eta)}`} min={0} max={sizes.length - 1} ends={["petit", "grand"]} onChange={(i) => set({ eta: sizes[i] })} />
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
            retain={[
              "La descente simple oublie le passé ; le momentum garde sa vitesse ; Adam règle une foulée pour chaque réglage.",
              "Un peu de momentum accélère dans une vallée étroite ; trop, et le point tourne longtemps autour du minimum.",
              "Avec μ = 0,9, le momentum multiplie le pas par dix : baissez η, surtout avec des mini-lots.",
              "Le η d’Adam est à peu près la longueur d’un pas : trop petit, il lui faut des milliers de pas quand le chemin est long.",
            ]}
            source={<>Source : Introduction to Machine Learning, séance 5 : la descente de gradient, la vallée étroite et le gradient stochastique par mini-lots. Adam y est nommé comme une version de la descente stochastique qui adapte le pas de chaque réglage, avec Kingma et Ba (2015) en référence. Le momentum (Polyak, 1964), les formules d’Adam, les comparaisons et les trois défis vont au-delà des diapositives. Surfaces et données simulées pour la fiche, calculs en JavaScript dans votre navigateur. Voir aussi{" "}
              <Link to="/descente-de-gradient">la descente de gradient</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link> · <Link to="/fonctions-de-perte">les fonctions de perte</Link></>}>
            <section>
              <h2>L'idée en mots simples</h2>
              <p>On descend une vallée dans le brouillard, en ne sentant que la pente sous ses pieds. La descente simple fait un pas proportionnel à cette pente, et oublie tout.</p>
              <p>Le momentum garde une part de sa vitesse, comme une bille qui roule : ce qui pousse toujours dans le même sens s’accumule, ce qui change de sens se compense.</p>
              <p>Adam donne à chaque réglage sa propre foulée : il divise la pente récente par sa taille habituelle, si bien qu’une pente énorme et une pente minuscule font avancer à peu près autant.</p>
            </section>
            <section>
              <h2>La formule, en direct</h2>
              <p>La pente g au départ de la vallée, avec les réglages de la partie « Prendre du momentum ».</p>
              <div className="formula panel">
                <Term expr={<>g<sub>1</sub></>} name="la pente au départ, sur le premier coefficient" value={fr(slopeAt(keep.surface, keep.surface.start)[0], 2)} color={SKY} />
                <span>,</span>
                <Term expr={<>η</>} name="la taille du pas" value={plain(keep.eta)} color={AMBER} />
                <span>,</span>
                <Term expr={<>μ</>} name="la part de vitesse gardée" value={plain(mu)} color={CORAL} />
                <span>,</span>
                <Term expr={<>η / (1 − μ)</>} name="le pas effectif, quand la pente ne change pas" value={plain(keep.eta / (1 - mu))} color={TEXT} />
              </div>
              <p>Descente simple : θ ← θ − η g.</p>
              <p>Momentum : v ← μ v + g, puis θ ← θ − η v. Si la pente reste la même, v grandit jusqu’à g / (1 − μ).</p>
              <p>Adam : <Whole>m ← β₁ m + (1 − β₁) g</Whole> et <Whole>s ← β₂ s + (1 − β₂) g²</Whole>, puis <Whole>θ ← θ − η m̂ / (√ŝ + ε)</Whole>, avec <Whole>m̂ = m / (1 − β₁ᵗ)</Whole> et <Whole>ŝ = s / (1 − β₂ᵗ)</Whole> après t pas.</p>
              <p className="muted small-text">θ désigne les réglages du modèle. Les β₁ = 0,9 et β₂ = 0,999 d’Adam sont deux parts de mémoire fixées, sans rapport avec les coefficients d’une régression ; ε = 10⁻⁸ évite de diviser par zéro.</p>
            </section>
            <section>
              <h2>Quel optimiseur choisir, et quand</h2>
              <div className="panel hand">
                <table className="fit words" aria-label="Quel optimiseur choisir, et quand">
                  <thead><tr><th scope="col">situation</th><th scope="col">choix</th><th scope="col">pourquoi</th></tr></thead>
                  <tbody>{WHICH.map(([situation, choice, why]) => <tr key={situation}><th scope="row">{situation}</th><td>{choice}</td><td>{why}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section>
              <h2>Refaire le calcul à la main</h2>
              <p>On cherche le minimum de (θ − 3)², de pente 2 (θ − 3), en partant de θ = 0 avec η = 0,1.</p>
              <div className="panel hand">
                <table className="fit" aria-label="Deux pas à la main sur (θ − 3)²">
                  <thead><tr><th scope="col">optimiseur</th><th scope="col">θ après 1 pas</th><th scope="col">θ après 2 pas</th></tr></thead>
                  <tbody>{KINDS.map((kind) => <tr key={kind}><th scope="row">{NAMES[kind]}</th>{hand[kind].map((v, i) => <td key={i}>{fr(v)}</td>)}</tr>)}</tbody>
                </table>
              </div>
              <p>La pente au départ vaut −6, puis −4,8 après un pas de la descente simple. Le momentum ajoute à cette nouvelle pente 0,9 fois l’ancienne : 0,9 × (−6) − 4,8 = −10,2.</p>
              <p>Au premier pas d’Adam, m̂ = g et ŝ = g² : il avance donc de η × g / |g|, soit η = 0,1, que la pente vaille 6 ou 6 000.</p>
            </section>
            <section>
              <h2>Les pièges</h2>
              <p>Aucun n’est toujours le meilleur : sur le bol rond de la fiche, la descente simple bien réglée arrive en {tuned(uneven(1), "sgd").steps} pas, Adam en {tuned(uneven(1), "adam").steps}.</p>
              <p>L’avance d’Adam sur des pentes inégales dépend de leur orientation. Sur la vallée en biais du cours (ρ = 0,95), chacun à son meilleur pas : descente simple {sgd} pas, momentum à {plain(MU)} {momentum}, Adam {adam}, et {tunedBoth(round).steps} si l’on règle aussi μ.</p>
              <p>Ajouter du momentum sans toucher au pas revient à le multiplier : sur une vallée calculée sans bruit cela peut aider, avec un exemple par pas cela peut tout faire exploser.</p>
              <p>Adam n’éteint pas le bruit : avec un exemple par pas, chacun à son meilleur départ, son pire écart passe de {adamNoise[0]} à {adamNoise[1]} quand le pas décroît. Le résumé de la séance 5 propose un pas décroissant « ou Adam » : dans cette simulation, Adam gagne lui aussi à voir son pas décroître.</p>
              <p>Faire décroître le pas oblige à revoir son départ. Avec 32 exemples par pas, au pire des {LATE} dernières époques, la descente simple reste à {gapText(latest(constant.gaps))} à pas constant, à {gapText(same)} si ce même pas décroît, et descend à {gapText(latest(tunedNoise("sgd", 32, true).gaps))} s’il décroît en partant de plus haut.</p>
              <p>Comparer deux optimiseurs avec le même η n’a pas de sens : chacun a le sien. Et sur un réseau, dont la perte a plusieurs vallées, comparez-les sur un échantillon de validation, avec plusieurs graines.</p>
            </section>
          </CourseSheet>
        );
      }} />
  );
}
