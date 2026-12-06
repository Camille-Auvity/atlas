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
  BATCH, constantLoss, DATA, EPOCHS, FNS, GOAL, LATE, outcome, slope, slopes, SMOOTH, start, STEEPEST, USUAL, value, WIDTH, type Fn,
} from "../lib/demos/activations";
import { num, powers } from "../lib/format";
import { LANG, tr } from "../lib/i18n";
import { activationSlopeReading, depthReading, layersReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";

const PARTS = [{ id: "shape", name: tr("La forme et la pente", "Shape and slope") }, { id: "layers", name: tr("À travers les couches", "Through the layers") }, { id: "deep", name: tr("Apprendre en profondeur", "Learning in depth") }] as const;
type Part = (typeof PARTS)[number]["id"];
const ASK: Record<Part, string> = {
  shape: tr("Un neurone passe sa somme z dans une fonction. Déplacez z, et lisez la pente : c’est par elle qu’on multiplie l’erreur qui remonte pendant l’apprentissage.",
    "A neuron passes its sum z through a function. Move z, and read the slope: it is what the error coming back up is multiplied by during learning."),
  layers: tr("Avant tout apprentissage, un réseau à plusieurs couches. Regardez ce que chacune reçoit comme pente, de la sortie jusqu’à la première.",
    "Before any learning, a network with several layers. See what slope each one receives, from the output back to the first."),
  deep: tr("Deux cents points dans un carré, à classer « dedans » ou « dehors » d’un disque. Le même réseau est entraîné avec chacune des quatre fonctions. Comparez avec une seule couche cachée.",
    "Two hundred points in a square, to classify as “inside” or “outside” a disc. The same network is trained with each of the four functions. Compare with a single hidden layer."),
};

const FN = tr("Quelle fonction ?", "Which function?");
const SUM = tr("Quelle somme reçoit le neurone ?", "What sum does the neuron receive?");
const LAYERS = tr("Combien de couches cachées ?", "How many hidden layers?");
const SCALE = tr("Quelle taille pour les poids de départ ?", "How large should the starting weights be?");
const SIZE = tr("Quelle taille de pas ?", "How large a step?");

const LABELS: Record<Fn, string> = { sigmoid: tr("Sigmoïde", "Sigmoid"), tanh: "tanh", relu: "ReLU", leaky: tr("ReLU à fuite", "Leaky ReLU") };
/** The names inside a sentence, as the demo writes them in French. */
const NAME_OF: Record<Fn, string> = { sigmoid: tr("sigmoïde", "sigmoid"), tanh: "tanh", relu: "ReLU", leaky: tr("ReLU à fuite", "leaky ReLU") };
const COLORS: Record<Fn, string> = { sigmoid: SKY, tanh: AMBER, relu: CORAL, leaky: MINT };
const OPTIONS = FNS.map((fn): [Fn, string] => [fn, LABELS[fn]]);
const DEEP = [1, 2, 4, 6, 8];
const PACES = [...RATES.slice(1), 1];
const SEED = 5;
// At this step, one sigmoid layer learns and six do not: what stops them is the depth.
const OPENING = { fn: "sigmoid" as Fn, z: 2, depth: 6, scale: 1, deep: 6, pace: 0.3 };

/** A slope: in powers of ten once it is below a thousandth. */
const steep = (v: number) => (v > 0 && v < 0.001 ? powers(v) : num(v));

/** A setting without needless zeros. */
const plain = (v: number) => (LANG === "en" ? String(Number(v.toPrecision(3))) : String(Number(v.toPrecision(3))).replace(".", ","));

const sizes = (question: string, scale: number, onChange: (v: number) => void) => (
  <Slider question={question} value={SCALES.indexOf(scale)} output={`c = ${plain(scale)}`} min={0} max={SCALES.length - 1} ends={[tr("minuscules", "tiny"), tr("très grands", "very large")]} onChange={(i) => onChange(SCALES[i])} />
);

/** The picture of a broken network: its loss as set now, beside the way it started. */
function Challenged({ challenge, knobs }: { challenge: ActChallenge; knobs: ActKnobs }): JSX.Element {
  return (
    <>
      <LossRuns constant={constantLoss(DATA)} label={tr("La perte au fil des époques, avec vos réglages et au départ du défi", "The loss over the epochs, with your settings and at the start of the challenge")}
        runs={[
          { name: tr("départ", "start"), color: MUTED, losses: run(challenge.id, BROKEN[challenge.id]).losses },
          { name: tr("vous", "you"), color: CORAL, losses: run(challenge.id, knobs).losses, dashed: true },
        ]} />
      <Legend entries={[[CORAL, tr("vos réglages (tirets)", "your settings (dashed)")], [MUTED, tr("au départ du défi", "at the start of the challenge")]]} />
      <p className="muted small-text">{tr(`Chaque point des courbes est la perte moyenne sur les ${SMOOTH} dernières époques.`, `Each point of the curves is the mean loss over the last ${SMOOTH} epochs.`)}</p>
    </>
  );
}

export default function Activations(): JSX.Element {
  useDocumentTitle(tr("Atlas — Fonctions d’activation", "Atlas — Activation functions"));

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
        <ResultCard wide headline={[tr("La pente en ce point", "The slope at this point"), steep(slope(fn, z))]} reading={activationSlopeReading({ fn, z, slope: slope(fn, z) })}
          figures={[[tr("La sortie g(z)", "The output g(z)"), num(value(fn, z))], [tr("La pente la plus forte possible", "The steepest possible slope"), plain(STEEPEST[fn])]]} />
      );
    }
    if (part === "layers") {
      const [first, last] = [layers[fn][0], layers[fn][depth - 1]];
      return (
        <ResultCard wide headline={[tr(`Pente de la couche 1, face à la couche ${depth}`, `Slope of layer 1, against layer ${depth}`), Number.isFinite(first + last) ? timesText(first, last) : tr("sans mesure", "off the scale")]}
          reading={layersReading({ first, last })}
          figures={[[tr("Couche 1", "Layer 1"), powers(first)], [tr(`Couche ${depth}`, `Layer ${depth}`), powers(last)]]} />
      );
    }
    const behind = runs.filter((r) => !(r.right >= GOAL)).map((r) => r.kind);
    return (
      <ResultCard wide headline={[tr("Fonctions qui apprennent", "Functions that learn"), tr(`${FNS.length - behind.length} sur ${FNS.length}`, `${FNS.length - behind.length} of ${FNS.length}`)]} reading={depthReading({ behind })}
        figures={runs.map((r): [string, string] => [LABELS[r.kind], percent(r.right)])} />
    );
  };

  const chart = () => {
    if (part === "shape") {
      return (
        <>
          <ShapePlot fn={fn} z={z} onPick={move} label={tr("Le long de la somme z, la fonction et sa pente", "Along the sum z, the function and its slope")} />
          <Legend entries={[[MINT, tr("la fonction g", "the function g")], [AMBER, tr("sa pente g′ (tirets)", "its slope g′ (dashed)")]]} />
        </>
      );
    }
    if (part === "layers") {
      return (
        <>
          <LogLines xName={tr("couche", "layer")} span={depth} floor={1e-14} label={tr("La pente de la perte, couche par couche, pour les quatre fonctions", "The slope of the loss, layer by layer, for the four functions")}
            ticks={Array.from({ length: depth + 1 }, (_, i) => [i, i === depth ? tr("sortie", "output") : String(i + 1)])}
            series={[...FNS.filter((k) => k !== fn), fn].map((kind) => ({ name: kind, color: COLORS[kind], values: layers[kind], dashed: kind !== fn }))} />
          <Legend entries={FNS.map((kind): [string, string] => [COLORS[kind], kind === fn ? tr(`${NAME_OF[kind]} (trait plein)`, `${NAME_OF[kind]} (solid line)`) : NAME_OF[kind]])} />
          <p className="muted small-text">
            {tr(`Au départ, avant tout apprentissage : ${WIDTH} neurones par couche, des poids tirés autour de 0 avec un écart-type de c / √(nombre d’entrées), des biais nuls.
            Chaque point est la taille typique de la pente de la perte sur les poids d’une couche, calculée sur les ${DATA.length} points. Un seul tirage des poids. Les courbes de la ReLU et de la ReLU à fuite se superposent presque.`,
              `At the start, before any learning: ${WIDTH} neurons per layer, weights drawn around 0 with a standard deviation of c / √(number of inputs), zero biases.
            Each point is the typical size of the slope of the loss on the weights of one layer, computed over the ${DATA.length} points. A single draw of the weights. The curves of ReLU and leaky ReLU almost overlap.`)}
          </p>
        </>
      );
    }
    return (
      <>
        <LossRuns constant={constantLoss(DATA)} label={tr("La perte au fil des époques, pour les quatre fonctions", "The loss over the epochs, for the four functions")}
          runs={runs.map((r) => ({ name: r.kind, color: COLORS[r.kind], losses: r.losses, dashed: r.kind === "leaky" }))} />
        <Legend entries={FNS.map((kind): [string, string] => [COLORS[kind], kind === "leaky" ? tr(`${NAME_OF[kind]} (tirets)`, `${NAME_OF[kind]} (dashed)`) : NAME_OF[kind]])} />
        <p className="muted small-text">
          {tr(`${WIDTH} neurones par couche, ${EPOCHS} époques par mini-lots de ${BATCH}. Chaque fonction part de ses poids habituels : c = ${plain(USUAL.sigmoid)} pour la sigmoïde et la tanh,
          c = ${plain(USUAL.relu)} pour les deux ReLU. Un seul tirage des poids : un autre peut changer le sort d’un réseau, le défi « La couche qui meurt » le montre.
          Apprendre, c’est bien classer au moins ${Math.round(100 * GOAL)} % de ces points, en moyenne sur les ${LATE} dernières époques.
          À petit pas, la sigmoïde reste sous le seuil même avec une seule couche : elle est alors simplement trop lente. Pour qu’on puisse la lire, la perte tracée est sa moyenne sur les ${SMOOTH} dernières époques : une époque seule saute beaucoup. Au-delà de ${num(0.8, 1)}, une courbe sort du cadre.`,
            `${WIDTH} neurons per layer, ${EPOCHS} epochs in mini-batches of ${BATCH}. Each function starts from its usual weights: c = ${plain(USUAL.sigmoid)} for the sigmoid and tanh,
          c = ${plain(USUAL.relu)} for the two ReLUs. A single draw of the weights: another can change a network’s fate, as the challenge “The layer that dies” shows.
          Learning means classifying at least ${Math.round(100 * GOAL)}% of these points correctly, on average over the last ${LATE} epochs.
          At a small step, the sigmoid stays under the bar even with a single layer: it is then simply too slow. To make it readable, the loss plotted is its mean over the last ${SMOOTH} epochs: a single epoch jumps a lot. Above ${num(0.8, 1)}, a curve leaves the frame.`)}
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
          <Slider question={SUM} value={z} output={`z = ${num(z, 1)}`} min={-6} max={6} step={0.1} ends={[tr("très négative", "very negative"), tr("très positive", "very positive")]} onChange={move} />
        </>
      );
    }
    if (part === "layers") {
      return (
        <>
          {choice}
          <Slider question={LAYERS} value={depth} min={2} max={8} ends={["2", "8"]} onChange={setDepth} />
          {sizes(SCALE, scale, setScale)}
          <button type="button" className="btn small" onClick={() => { setFn(OPENING.fn); setDepth(OPENING.depth); setScale(OPENING.scale); }}>{tr("Réinitialiser", "Reset")}</button>
        </>
      );
    }
    return (
      <>
        <Slider question={LAYERS} value={DEEP.indexOf(deep)} output={String(deep)} min={0} max={DEEP.length - 1} ends={["1", "8"]} onChange={(i) => setDeep(DEEP[i])} />
        <Slider question={SIZE} value={PACES.indexOf(pace)} output={`η = ${plain(pace)}`} min={0} max={PACES.length - 1} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={(i) => setPace(PACES[i])} />
      </>
    );
  };

  // The first hidden neuron of the forward pass worked by hand in Session 5 reaches −0,5.
  const OFF = -0.5;

  return (
    <ThreeMoments to="/fonctions-activation" title={tr("Fonctions d’activation", "Activation functions")}
      lead={tr("Ce qu’un neurone fait de sa somme, et ce que cela change quand les couches s’empilent.", "What a neuron does with its sum, and what that changes when layers stack up.")}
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
                  : <Slider question={SIZE} value={RATES.indexOf(knobs.rate)} output={`η = ${plain(knobs.rate)}`} min={0} max={RATES.length - 1} ends={[tr("petit", "small"), tr("grand", "large")]} onChange={(i) => set({ rate: RATES[i] })} />}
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
            retain={tr([
              "La fonction d’activation donne au réseau ses courbes ; sa pente décide de ce que reçoit chaque couche.",
              "La pente de la sigmoïde ne dépasse jamais 0,25 : en profondeur, le signal s’éteint en remontant.",
              "La ReLU dans les couches cachées pour commencer ; la fuite si des neurones meurent.",
              "La taille des poids de départ compte : trop petits ou trop grands, un réseau profond apprend mal, ou pas du tout.",
            ], [
              "The activation function gives the network its curves; its slope decides what each layer receives.",
              "The slope of the sigmoid never exceeds 0.25: in depth, the signal dies out on the way back up.",
              "ReLU in the hidden layers to begin with; the leaky version if neurons die.",
              "The size of the starting weights matters: too small or too large, a deep network learns badly, or not at all.",
            ])}
            source={tr(<>Source : Introduction to Machine Learning, séance 5 : le neurone, la sigmoïde et la ReLU, la dérivée de la ReLU, et un neurone éteint qui n’apprend rien. La tanh, la ReLU à fuite (Maas et coll., 2013), la disparition des pentes, la taille des poids de départ (Glorot et Bengio, 2010 ; He et coll., 2015), les comparaisons et les trois défis vont au-delà des diapositives. Points simulés pour la fiche, réseaux entraînés en JavaScript dans votre navigateur. Voir aussi{" "}
              <Link to="/neurone">le neurone seul</Link> · <Link to="/propagation-avant">la propagation avant</Link> · <Link to="/reseau-de-neurones">le réseau de neurones</Link> · <Link to="/optimiseurs">les optimiseurs</Link></>,
              <>Source: Introduction to Machine Learning, session 5: the neuron, the sigmoid and ReLU, the derivative of ReLU, and a dead neuron that learns nothing. Tanh, leaky ReLU (Maas et al., 2013), vanishing slopes, the size of the starting weights (Glorot and Bengio, 2010; He et al., 2015), the comparisons and the three challenges go beyond the slides. Points simulated for the entry, networks trained in JavaScript in your browser. See also{" "}
              <Link to="/neurone">the single neuron</Link> · <Link to="/propagation-avant">the forward pass</Link> · <Link to="/reseau-de-neurones">the neural network</Link> · <Link to="/optimiseurs">the optimizers</Link></>)}>
            <section>
              <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
              <p>{tr("Chaque neurone fait une somme, puis la passe dans une fonction. Sans elle, des couches empilées ne feraient jamais mieux qu’une droite.", "Each neuron computes a sum, then passes it through a function. Without it, stacked layers would never do better than a straight line.")}</p>
              <p>{tr("Sa forme dit ce que le neurone répond. Sa pente compte autant : pendant l’apprentissage, l’erreur remonte les couches, et chaque neurone la multiplie par la pente de sa fonction.", "Its shape says what the neuron answers. Its slope matters just as much: during learning, the error travels back up the layers, and each neuron multiplies it by the slope of its function.")}</p>
              <p>{tr("Quand cette pente est petite couche après couche, les premières ne reçoivent presque plus rien et n’apprennent pas.", "When that slope is small layer after layer, the first layers receive almost nothing and do not learn.")}</p>
            </section>
            <section>
              <h2>{tr("La formule, en direct", "The formula, live")}</h2>
              <p>{tr(`Avec la fonction et la somme de la partie « La forme et la pente » : ici la ${NAME_OF[fn]}.`, `With the function and the sum of the “Shape and slope” part: here the ${NAME_OF[fn]}.`)}</p>
              <div className="formula panel">
                <Term expr={<>z</>} name={tr("la somme du neurone", "the neuron’s sum")} value={num(z, 1)} color={TEXT} />
                <span>,</span>
                <Term expr={<>g(z)</>} name={tr("ce qu’il répond", "what it answers")} value={num(value(fn, z))} color={MINT} />
                <span>,</span>
                <Term expr={<>g′(z)</>} name={tr("ce qu’il laisse remonter", "what it lets back up")} value={steep(slope(fn, z))} color={AMBER} />
              </div>
              <p>{tr("Dans le retour en arrière, l’erreur qui traverse un neurone est multipliée par g′(z), puis par les poids qui le relient à la couche d’avant.", "On the way back, the error that passes through a neuron is multiplied by g′(z), then by the weights that connect it to the previous layer.")}</p>
            </section>
            <section>
              <h2>{tr("Les quatre fonctions", "The four functions")}</h2>
              <div className="panel hand">
                <table className="fit words" aria-label={tr("Les quatre fonctions", "The four functions")}>
                  <thead><tr><th scope="col">{tr("fonction", "function")}</th><th scope="col">g(z)</th><th scope="col">{tr("pente", "slope")}</th></tr></thead>
                  <tbody>
                    <tr><th scope="row">{NAME_OF.sigmoid}</th><td>1 / (1 + e⁻ᶻ)</td><td>{tr(`g (1 − g), au plus ${num(0.25, 2)}`, `g (1 − g), at most ${num(0.25, 2)}`)}</td></tr>
                    <tr><th scope="row">tanh</th><td>(eᶻ − e⁻ᶻ) / (eᶻ + e⁻ᶻ)</td><td>{tr("1 − g², au plus 1", "1 − g², at most 1")}</td></tr>
                    <tr><th scope="row">ReLU</th><td>max(0, z)</td><td>{tr("1 si z > 0, sinon 0", "1 if z > 0, otherwise 0")}</td></tr>
                    <tr><th scope="row">{NAME_OF.leaky}</th><td>{tr(`z si z > 0, sinon ${num(0.01, 2)} z`, `z if z > 0, otherwise ${num(0.01, 2)} z`)}</td><td>{tr(`1 si z > 0, sinon ${num(0.01, 2)}`, `1 if z > 0, otherwise ${num(0.01, 2)}`)}</td></tr>
                  </tbody>
                </table>
              </div>
            </section>
            <section>
              <h2>{tr("Quelle fonction choisir, et où", "Which function to choose, and where")}</h2>
              <div className="panel hand">
                <table className="fit words" aria-label={tr("Quelle fonction choisir, et où", "Which function to choose, and where")}>
                  <thead><tr><th scope="col">{tr("situation", "situation")}</th><th scope="col">{tr("choix", "choice")}</th><th scope="col">{tr("pourquoi", "why")}</th></tr></thead>
                  <tbody>{WHICH.map(([where, choice_, why]) => <tr key={where}><th scope="row">{where}</th><td>{choice_}</td><td>{why}</td></tr>)}</tbody>
                </table>
              </div>
            </section>
            <section>
              <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
              <p>{tr(`Dans le calcul de la séance 5, le premier neurone caché reçoit z = 1 + ${num(0.5, 1)} × 1 − 1 × 2 = −${num(0.5, 1)}.`, `In the session 5 calculation, the first hidden neuron receives z = 1 + ${num(0.5, 1)} × 1 − 1 × 2 = −${num(0.5, 1)}.`)}</p>
              <div className="panel hand">
                <table className="fit" aria-label={tr("Le premier neurone caché du cours, avec chaque fonction", "The course’s first hidden neuron, with each function")}>
                  <thead><tr><th scope="col">{tr("fonction", "function")}</th><th scope="col">{tr("sortie", "output")}</th><th scope="col">{tr("pente", "slope")}</th></tr></thead>
                  <tbody>{FNS.map((kind) => <tr key={kind}><th scope="row">{NAME_OF[kind]}</th><td>{num(value(kind, OFF))}</td><td>{num(slope(kind, OFF))}</td></tr>)}</tbody>
                </table>
              </div>
              <p>{tr("Avec la ReLU du cours, ce neurone est éteint : cette observation ne lui apporte aucune correction.", "With the course’s ReLU, this neuron is off: this observation brings it no correction.")}</p>
              <p>{tr(`Six sigmoïdes à la suite multiplient l’erreur par au plus ${num(0.25, 2)}⁶ = ${powers(0.25 ** 6)}, avant même de compter les poids.`, `Six sigmoids in a row multiply the error by at most ${num(0.25, 2)}⁶ = ${powers(0.25 ** 6)}, before even counting the weights.`)}</p>
            </section>
            <section>
              <h2>{tr("Les pièges", "The pitfalls")}</h2>
              <p>{tr(`La pente n’est qu’un facteur, les poids multiplient aussi l’erreur : en fin d’entraînement, à η = ${plain(BROKEN.deep.rate)} et c = ${plain(large)}, la sigmoïde à ${DEPTH} couches classe bien ${percent(sigmoidDeep(large, SEED))} des points avec un tirage, ${percent(sigmoidDeep(large, OTHER))} avec un autre ; à c = 1, aucun des deux ne dépasse ${percent(Math.max(sigmoidDeep(1, SEED), sigmoidDeep(1, OTHER)))}. De grands poids peuvent aider, sans garantie.`,
                `The slope is only one factor, the weights multiply the error too: at the end of training, at η = ${plain(BROKEN.deep.rate)} and c = ${plain(large)}, the ${DEPTH}-layer sigmoid classifies ${percent(sigmoidDeep(large, SEED))} of the points correctly with one draw, ${percent(sigmoidDeep(large, OTHER))} with another; at c = 1, neither exceeds ${percent(Math.max(sigmoidDeep(1, SEED), sigmoidDeep(1, OTHER)))}. Large weights can help, with no guarantee.`)}</p>
              <p>{tr(`Un tirage peut tout changer : à η = ${plain(BROKEN.dead.rate)}, la ReLU à ${DEPTH} couches classe bien ${percent(lucky.right)} des points avec un tirage, ${percent(unlucky.right)} avec un autre. C’est rare : sur vingt tirages essayés pour la fiche, un seul finit avec une couche entière muette. D’où l’intérêt d’en essayer plusieurs avant de conclure.`,
                `A draw can change everything: at η = ${plain(BROKEN.dead.rate)}, the ${DEPTH}-layer ReLU classifies ${percent(lucky.right)} of the points correctly with one draw, ${percent(unlucky.right)} with another. It is rare: out of twenty draws tried for the entry, only one ends with an entire layer silent. Hence the value of trying several before concluding.`)}</p>
              <p>{tr(`Quelques neurones muets ne sont pas un drame : dans le réseau qui apprend, ${mute} neurones sur ${DEPTH * WIDTH} ne sont jamais positifs. Une couche entière, si.`,
                `A few silent neurons are no tragedy: in the network that learns, ${mute} neurons out of ${DEPTH * WIDTH} are never positive. An entire layer is.`)}</p>
              <p>{tr(`Des poids trop grands font exploser les pentes des ReLU : à c = ${plain(large)} et ${DEPTH} couches, la première couche reçoit au départ une pente de ${powers(slopes(start(DEPTH, large, SEED), DATA, "relu")[0])}.`,
                `Weights that are too large make ReLU slopes explode: at c = ${plain(large)} and ${DEPTH} layers, the first layer starts out receiving a slope of ${powers(slopes(start(DEPTH, large, SEED), DATA, "relu")[0])}.`)}</p>
            </section>
          </CourseSheet>
        );
      }} />
  );
}

const WHICH: [where: string, choice: string, why: string][] = [
  [tr("Dans les couches cachées, pour commencer", "In the hidden layers, to begin with"), tr("la ReLU", "ReLU"), tr("sa pente vaut 1 quand le neurone répond", "its slope is 1 when the neuron responds")],
  [tr("Des neurones restent à 0", "Some neurons stay at 0"), tr("la ReLU à fuite", "leaky ReLU"), tr("un centième de l’erreur remonte toujours", "a hundredth of the error always comes back up")],
  [tr("Un petit réseau, des variables centrées", "A small network, centered features"), "tanh", tr("des sorties centrées sur 0, des courbes lisses", "outputs centered on 0, smooth curves")],
  [tr("En sortie, deux classes", "At the output, two classes"), tr("la sigmoïde", "the sigmoid"), tr("une probabilité entre 0 et 1", "a probability between 0 and 1")],
  [tr("En sortie, plusieurs classes", "At the output, several classes"), tr("la softmax", "softmax"), tr("des probabilités qui font 100 %", "probabilities that add up to 100%")],
  [tr("En sortie, un nombre à prédire", "At the output, a number to predict"), tr("aucune", "none"), tr("la réponse ne doit pas être bornée", "the answer must not be bounded")],
];
