import { useMemo, useState, type JSX } from "react";
import { Link } from "react-router-dom";
import { LossRuns, ShapePlot } from "../components/lab/actCharts";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { CourseSheet } from "../components/lab/CourseSheet";
import { LogLines } from "../components/lab/descentCharts";
import { Legend } from "../components/lab/lossCharts";
import { ResultCard } from "../components/lab/ResultCard";
import { Term } from "../components/lab/Term";
import { ThreeMoments } from "../components/lab/ThreeMoments";
import { Workbench } from "../components/lab/Workbench";
import { AMBER, CORAL, MINT, MUTED, SKY, TEXT } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { ACT_CHALLENGES, BROKEN, DEPTH, percent, RATES, run, SCALES, timesText, type ActChallenge, type ActKnobs } from "../lib/challenges/activations";
import {
  BATCH, constantLoss, DATA, EPOCHS, FNS, GOAL, LATE, NAMES, outcome, slope, slopes, SMOOTH, start, STEEPEST, USUAL, value, WIDTH, type Fn,
} from "../lib/demos/activations";
import { fr, powers } from "../lib/format";
import { activationSlopeReading, depthReading, layersReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "shape", name: "La forme et la pente" }, { id: "layers", name: "À travers les couches" }, { id: "deep", name: "Apprendre en profondeur" }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  shape: "Un neurone passe sa somme z dans une fonction. Déplacez z, et lisez la pente : c’est par elle qu’on multiplie l’erreur qui remonte pendant l’apprentissage.",
  layers: "Avant tout apprentissage, un réseau à plusieurs couches. Regardez ce que chacune reçoit comme pente, de la sortie jusqu’à la première.",
  deep: "Deux cents points dans un carré, à classer « dedans » ou « dehors » d’un disque. Le même réseau est entraîné avec chacune des quatre fonctions. Comparez avec une seule couche cachée.",
};

const FN = "Quelle fonction ?";
const SUM = "Quelle somme reçoit le neurone ?";
const LAYERS = "Combien de couches cachées ?";
const SCALE = "Quelle taille pour les poids de départ ?";
const SIZE = "Quelle taille de pas ?";

const LABELS: Record<Fn, string> = { sigmoid: "Sigmoïde", tanh: "tanh", relu: "ReLU", leaky: "ReLU à fuite" };
const COLORS: Record<Fn, string> = { sigmoid: SKY, tanh: AMBER, relu: CORAL, leaky: MINT };
const OPTIONS = FNS.map((fn): [Fn, string] => [fn, LABELS[fn]]);
const DEEP = [1, 2, 4, 6, 8];
const PACES = [...RATES.slice(1), 1];
const SEED = 5;
// At this step, one sigmoid layer learns and six do not: what stops them is the depth.
const OPENING = { fn: "sigmoid" as Fn, z: 2, depth: 6, scale: 1, deep: 6, pace: 0.3 };

/** A slope: in powers of ten once it is below a thousandth. */
const steep = (v: number) => (v > 0 && v < 0.001 ? powers(v) : fr(v));

/** A setting without needless zeros. */
const plain = (v: number) => String(Number(v.toPrecision(3))).replace(".", ",");

const sizes = (question: string, scale: number, onChange: (v: number) => void) => (
  <Slider question={question} value={SCALES.indexOf(scale)} output={`c = ${plain(scale)}`} min={0} max={SCALES.length - 1} ends={["minuscules", "très grands"]} onChange={(i) => onChange(SCALES[i])} />
);

/** The picture of a broken network: its loss as set now, beside the way it started. */
function Challenged({ challenge, knobs }: { challenge: ActChallenge; knobs: ActKnobs }): JSX.Element {
  return (
    <>
      <LossRuns constant={constantLoss(DATA)} label="La perte au fil des époques, avec vos réglages et au départ du défi"
        runs={[
          { name: "départ", color: MUTED, losses: run(challenge.id, BROKEN[challenge.id]).losses },
          { name: "vous", color: CORAL, losses: run(challenge.id, knobs).losses, dashed: true },
        ]} />
      <Legend entries={[[CORAL, "vos réglages (tirets)"], [MUTED, "au départ du défi"]]} />
      <p className="muted small-text">Chaque point des courbes est la perte moyenne sur les {SMOOTH} dernières époques.</p>
    </>
  );
}

export default function Activations(): JSX.Element {
  useDocumentTitle("Atlas — Fonctions d’activation");

  const [part, setPart] = useState<Part>("shape");
  const [fn, setFn] = useState(OPENING.fn);
  const [z, setZ] = useState(OPENING.z);
  const [depth, setDepth] = useState(OPENING.depth);
  const [scale, setScale] = useState(OPENING.scale);
  const [deep, setDeep] = useState(OPENING.deep);
  const [pace, setPace] = useState(OPENING.pace);
  const [broken, setBroken] = useState(() => untouched(ACT_CHALLENGES));

  const layers = useMemo(() => {
    const found = {} as Record<Fn, number[]>;
    for (const kind of FNS) found[kind] = slopes(start(depth, scale, SEED), DATA, kind);
    return found;
  }, [depth, scale]);

  // Four trainings: walked only when their part is on screen.
  const runs = useMemo(() => (part === "deep" ? FNS.map((kind) => ({ kind, ...outcome(kind, deep, USUAL[kind], pace, SEED) })) : []), [part, deep, pace]);

  const move = (v: number) => setZ(Math.round(Math.max(-6, Math.min(6, v)) * 10) / 10);

  const result = () => {
    if (part === "shape") {
      return (
        <ResultCard wide headline={["La pente en ce point", steep(slope(fn, z))]} reading={activationSlopeReading({ fn, z, slope: slope(fn, z) })}
          figures={[["La sortie g(z)", fr(value(fn, z))], ["La pente la plus forte possible", plain(STEEPEST[fn])]]} />
      );
    }
    if (part === "layers") {
      const [first, last] = [layers[fn][0], layers[fn][depth - 1]];
      return (
        <ResultCard wide headline={[`Pente de la couche 1, face à la couche ${depth}`, Number.isFinite(first + last) ? timesText(first, last) : "sans mesure"]}
          reading={layersReading({ first, last })}
          figures={[["Couche 1", powers(first)], [`Couche ${depth}`, powers(last)]]} />
      );
    }
    const behind = runs.filter((r) => !(r.right >= GOAL)).map((r) => r.kind);
    return (
      <ResultCard wide headline={["Fonctions qui apprennent", `${FNS.length - behind.length} sur ${FNS.length}`]} reading={depthReading({ behind })}
        figures={runs.map((r): [string, string] => [LABELS[r.kind], percent(r.right)])} />
    );
  };

  const chart = () => {
    if (part === "shape") {
      return (
        <>
          <ShapePlot fn={fn} z={z} onPick={move} label="Le long de la somme z, la fonction et sa pente" />
          <Legend entries={[[MINT, "la fonction g"], [AMBER, "sa pente g′ (tirets)"]]} />
        </>
      );
    }
    if (part === "layers") {
      return (
        <>
          <LogLines xName="couche" span={depth} floor={1e-14} label="La pente de la perte, couche par couche, pour les quatre fonctions"
            ticks={Array.from({ length: depth + 1 }, (_, i) => [i, i === depth ? "sortie" : String(i + 1)])}
            series={[...FNS.filter((k) => k !== fn), fn].map((kind) => ({ name: kind, color: COLORS[kind], values: layers[kind], dashed: kind !== fn }))} />
          <Legend entries={FNS.map((kind): [string, string] => [COLORS[kind], kind === fn ? `${NAMES[kind]} (trait plein)` : NAMES[kind]])} />
          <p className="muted small-text">
            Au départ, avant tout apprentissage : {WIDTH} neurones par couche, des poids tirés autour de 0 avec un écart-type de c / √(nombre d’entrées), des biais nuls.
            Chaque point est la taille typique de la pente de la perte sur les poids d’une couche, calculée sur les {DATA.length} points. Un seul tirage des poids. Les courbes de la ReLU et de la ReLU à fuite se superposent presque.
          </p>
        </>
      );
    }
    return (
      <>
        <LossRuns constant={constantLoss(DATA)} label="La perte au fil des époques, pour les quatre fonctions"
          runs={runs.map((r) => ({ name: r.kind, color: COLORS[r.kind], losses: r.losses, dashed: r.kind === "leaky" }))} />
        <Legend entries={FNS.map((kind): [string, string] => [COLORS[kind], kind === "leaky" ? `${NAMES[kind]} (tirets)` : NAMES[kind]])} />
        <p className="muted small-text">
          {WIDTH} neurones par couche, {EPOCHS} époques par mini-lots de {BATCH}. Chaque fonction part de ses poids habituels : c = {plain(USUAL.sigmoid)} pour la sigmoïde et la tanh,
          c = {plain(USUAL.relu)} pour les deux ReLU. Un seul tirage des poids : un autre peut changer le sort d’un réseau, le défi « La couche qui meurt » le montre.
          Apprendre, c’est bien classer au moins {Math.round(100 * GOAL)} % de ces points, en moyenne sur les {LATE} dernières époques.
          À petit pas, la sigmoïde reste sous le seuil même avec une seule couche : elle est alors simplement trop lente. Pour qu’on puisse la lire, la perte tracée est sa moyenne sur les {SMOOTH} dernières époques : une époque seule saute beaucoup. Au-delà de 0,8, une courbe sort du cadre.
        </p>
      </>
    );
  };

  const choice = <Choice question={FN} value={fn} options={OPTIONS} onChange={setFn} />;

  const controls = () => {
    if (part === "shape") {
      return (
        <>
          {choice}
          <Slider question={SUM} value={z} output={`z = ${fr(z, 1)}`} min={-6} max={6} step={0.1} ends={["très négative", "très positive"]} onChange={move} />
        </>
      );
    }
    if (part === "layers") {
      return (
        <>
          {choice}
          <Slider question={LAYERS} value={depth} min={2} max={8} ends={["2", "8"]} onChange={setDepth} />
          {sizes(SCALE, scale, setScale)}
          <button type="button" className="btn small" onClick={() => { setFn(OPENING.fn); setDepth(OPENING.depth); setScale(OPENING.scale); }}>Réinitialiser</button>
        </>
      );
    }
    return (
      <>
        <Slider question={LAYERS} value={DEEP.indexOf(deep)} output={String(deep)} min={0} max={DEEP.length - 1} ends={["1", "8"]} onChange={(i) => setDeep(DEEP[i])} />
        <Slider question={SIZE} value={PACES.indexOf(pace)} output={`η = ${plain(pace)}`} min={0} max={PACES.length - 1} ends={["petit", "grand"]} onChange={(i) => setPace(PACES[i])} />
      </>
    );
  };

  // The first hidden neuron of the forward pass worked by hand in Session 5 reaches −0,5.
  const OFF = -0.5;

  return (
    <ThreeMoments to="/fonctions-activation" title="Fonctions d’activation"
      lead="Ce qu’un neurone fait de sa somme, et ce que cela change quand les couches s’empilent."
      manipulate={(toBreak) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toBreak} ask={ASK[part]} result={result()} controls={controls()}>
          {chart()}
        </Workbench>
      )}
      breaking={() => (
        <Breaking challenges={ACT_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => {
            const which = <Choice question={FN} value={knobs.fn} options={OPTIONS} onChange={(v) => set({ fn: v })} />;
            if (challenge.id === "weights") return sizes(SCALE, knobs.scale, (v) => set({ scale: v }));
            return (
              <>
                {which}
                {challenge.id === "deep"
                  ? sizes(SCALE, knobs.scale, (v) => set({ scale: v }))
                  : <Slider question={SIZE} value={RATES.indexOf(knobs.rate)} output={`η = ${plain(knobs.rate)}`} min={0} max={RATES.length - 1} ends={["petit", "grand"]} onChange={(i) => set({ rate: RATES[i] })} />}
              </>
            );
          }} />
      )}
      course={() => {
        const large = SCALES[SCALES.length - 1];
        // The six sigmoid layers of the first challenge, with large and usual weights, on two draws.
        const sigmoidDeep = (c: number, seed: number) => outcome("sigmoid", DEPTH, c, BROKEN.deep.rate, seed).right;
        const OTHER = 3;
        const lucky = outcome("relu", DEPTH, USUAL.relu, 0.1, SEED);
        const unlucky = run("dead", BROKEN.dead);
        const mute = lucky.silent.reduce((s, n) => s + n, 0);
        return (
          <CourseSheet
            retain={[
              "La fonction d’activation donne au réseau ses courbes ; sa pente décide de ce que reçoit chaque couche.",
              "La pente de la sigmoïde ne dépasse jamais 0,25 : en profondeur, le signal s’éteint en remontant.",
              "La ReLU dans les couches cachées pour commencer ; la fuite si des neurones meurent.",
              "La taille des poids de départ compte : trop petits ou trop grands, un réseau profond apprend mal, ou pas du tout.",
            ]}
            source={<>Source : Introduction to Machine Learning, séance 5 : le neurone, la sigmoïde et la ReLU, la dérivée de la ReLU, et un neurone éteint qui n’apprend rien. La tanh, la ReLU à fuite (Maas et coll., 2013), la disparition des pentes, la taille des poids de départ (Glorot et Bengio, 2010 ; He et coll., 2015), les comparaisons et les trois défis vont au-delà des diapositives. Points simulés pour la fiche, réseaux entraînés en JavaScript dans votre navigateur. Voir aussi{" "}
              <Link to="/neurone">le neurone seul</Link> · <Link to="/propagation-avant">la propagation avant</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link> · <Link to="/optimiseurs">les optimiseurs</Link></>}>
            <section>
              <h2>L'idée en mots simples</h2>
              <p>Chaque neurone fait une somme, puis la passe dans une fonction. Sans elle, des couches empilées ne feraient jamais mieux qu’une droite.</p>
              <p>Sa forme dit ce que le neurone répond. Sa pente compte autant : pendant l’apprentissage, l’erreur remonte les couches, et chaque neurone la multiplie par la pente de sa fonction.</p>
              <p>Quand cette pente est petite couche après couche, les premières ne reçoivent presque plus rien et n’apprennent pas.</p>
            </section>
            <section>
              <h2>La formule, en direct</h2>
              <p>Avec la fonction et la somme de la partie « La forme et la pente » : ici la {NAMES[fn]}.</p>
              <div className="formula panel">
                <Term expr={<>z</>} name="la somme du neurone" value={fr(z, 1)} color={TEXT} />
                <span>,</span>
                <Term expr={<>g(z)</>} name="ce qu’il répond" value={fr(value(fn, z))} color={MINT} />
                <span>,</span>
                <Term expr={<>g′(z)</>} name="ce qu’il laisse remonter" value={steep(slope(fn, z))} color={AMBER} />
              </div>
              <p>Dans le retour en arrière, l’erreur qui traverse un neurone est multipliée par g′(z), puis par les poids qui le relient à la couche d’avant.</p>
            </section>
            <section>
              <h2>Les quatre fonctions</h2>
              <div className="panel hand">
                <table className="fit words" aria-label="Les quatre fonctions">
                  <thead><tr><th scope="col">fonction</th><th scope="col">g(z)</th><th scope="col">pente</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">sigmoïde</th><td>1 / (1 + e⁻ᶻ)</td><td>g (1 − g), au plus 0,25</td></tr>
                    <tr><th scope="row">tanh</th><td>(eᶻ − e⁻ᶻ) / (eᶻ + e⁻ᶻ)</td><td>1 − g², au plus 1</td></tr>
                    <tr><th scope="row">ReLU</th><td>max(0, z)</td><td>1 si z &gt; 0, sinon 0</td></tr>
                    <tr><th scope="row">ReLU à fuite</th><td>z si z &gt; 0, sinon 0,01 z</td><td>1 si z &gt; 0, sinon 0,01</td></tr>
                  </tbody>
                </table>
              </div>
            </section>
            <section>
              <h2>Quelle fonction choisir, et où</h2>
              <div className="panel hand">
                <table className="fit words" aria-label="Quelle fonction choisir, et où">
                  <thead><tr><th scope="col">situation</th><th scope="col">choix</th><th scope="col">pourquoi</th></tr></thead>
                  <tbody>{WHICH.map(([where, choice_, why]) => <tr key={where}><th scope="row">{where}</th><td>{choice_}</td><td>{why}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section>
              <h2>Refaire le calcul à la main</h2>
              <p>Dans le calcul de la séance 5, le premier neurone caché reçoit z = 1 + 0,5 × 1 − 1 × 2 = −0,5.</p>
              <div className="panel hand">
                <table className="fit" aria-label="Le premier neurone caché du cours, avec chaque fonction">
                  <thead><tr><th scope="col">fonction</th><th scope="col">sortie</th><th scope="col">pente</th></tr></thead>
                  <tbody>{FNS.map((kind) => <tr key={kind}><th scope="row">{NAMES[kind]}</th><td>{fr(value(kind, OFF))}</td><td>{fr(slope(kind, OFF))}</td></tr>)}</tbody>
                </table>
              </div>
              <p>Avec la ReLU du cours, ce neurone est éteint : cette observation ne lui apporte aucune correction.</p>
              <p>Six sigmoïdes à la suite multiplient l’erreur par au plus 0,25⁶ = {powers(0.25 ** 6)}, avant même de compter les poids.</p>
            </section>
            <section>
              <h2>Les pièges</h2>
              <p>La pente n’est qu’un facteur, les poids multiplient aussi l’erreur : en fin d’entraînement, à η = {plain(BROKEN.deep.rate)} et c = {plain(large)}, la sigmoïde à {DEPTH} couches classe bien {percent(sigmoidDeep(large, SEED))} des points avec un tirage, {percent(sigmoidDeep(large, OTHER))} avec un autre ; à c = 1, aucun des deux ne dépasse {percent(Math.max(sigmoidDeep(1, SEED), sigmoidDeep(1, OTHER)))}. De grands poids peuvent aider, sans garantie.</p>
              <p>Un tirage peut tout changer : à η = {plain(BROKEN.dead.rate)}, la ReLU à {DEPTH} couches classe bien {percent(lucky.right)} des points avec un tirage, {percent(unlucky.right)} avec un autre. C’est rare : sur vingt tirages essayés pour la fiche, un seul finit avec une couche entière muette. D’où l’intérêt d’en essayer plusieurs avant de conclure.</p>
              <p>Quelques neurones muets ne sont pas un drame : dans le réseau qui apprend, {mute} neurones sur {DEPTH * WIDTH} ne sont jamais positifs. Une couche entière, si.</p>
              <p>Des poids trop grands font exploser les pentes des ReLU : à c = {plain(large)} et {DEPTH} couches, la première couche reçoit au départ une pente de {powers(slopes(start(DEPTH, large, SEED), DATA, "relu")[0])}.</p>
            </section>
          </CourseSheet>
        );
      }} />
  );
}

const WHICH: [where: string, choice: string, why: string][] = [
  ["Dans les couches cachées, pour commencer", "la ReLU", "sa pente vaut 1 quand le neurone répond"],
  ["Des neurones restent à 0", "la ReLU à fuite", "un centième de l’erreur remonte toujours"],
  ["Un petit réseau, des variables centrées", "la tanh", "des sorties centrées sur 0, des courbes lisses"],
  ["En sortie, deux classes", "la sigmoïde", "une probabilité entre 0 et 1"],
  ["En sortie, plusieurs classes", "la softmax", "des probabilités qui font 100 %"],
  ["En sortie, un nombre à prédire", "aucune", "la réponse ne doit pas être bornée"],
];
