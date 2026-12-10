import { repaired, type Challenge } from "../challenge";
import { apply, corners, cutAt, linearPieces, randomDeep, vee, VEE_NET, wrongOn, type Final } from "../demos/forward";
import { forward, parameterCount, train, type Activation, type Net, type Sample } from "../demos/net";
import { fixed, num } from "../format";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// The data of the three parts of the fiche, and the three ways it breaks a forward pass.

/** The settings the three parts open with: the observation of the course first. */
export const OPENING = { x1: 1, x2: 2, threshold: 0.2, layers: 1, activation: "relu" as Activation };

function memo<T>(build: (key: string) => T): (key: string) => T {
  const known = new Map<string, T>();
  return (key) => {
    let value = known.get(key);
    if (value === undefined) known.set(key, (value = build(key)));
    return value;
  };
}

export const CORNERS = corners();

export const thresholdRun = (t: number): { net: Net; wrong: number[] } => {
  const net = cutAt(t);
  return { net, wrong: wrongOn(net, CORNERS) };
};

export type PiecesRun = ReturnType<typeof linearPieces> & { net: Net; weights: number };
const pieces = memo((key): PiecesRun => {
  const [layers, activation] = key.split(" ") as [string, Activation];
  const net = randomDeep(Number(layers));
  return { ...linearPieces(net, activation), net, weights: parameterCount(net) };
});
export const piecesRun = (layers: number, activation: Activation): PiecesRun => pieces(`${layers} ${activation}`);

export type FlatFix = "none" | "deeper" | "wider" | "relu";
export type UnitsFix = "raw" | "own" | "train";
export type ForwardKnobs = { flat: FlatFix; units: UnitsFix; final: Final };
export type ForwardId = "flat" | "units" | "final";
export type ForwardChallenge = Challenge<ForwardKnobs> & { id: ForwardId; offers: (keyof ForwardKnobs)[] };

const FLAT_RUNS: Record<FlatFix, { hidden: number[]; activation: Activation }> = {
  none: { hidden: [4], activation: "none" },
  deeper: { hidden: [4, 4], activation: "none" },
  wider: { hidden: [16], activation: "none" },
  relu: { hidden: [4], activation: "relu" },
};
export const FLAT_EPOCHS = 300;

/** The same measurements in the units they are recorded in. */
const recorded = (x: number[]) => x.map((v) => 50 + 20 * v);
const spreadOf = (rows: number[][]) => [0, 1].map((a) => {
  const mean = rows.reduce((t, r) => t + r[a], 0) / rows.length;
  return { mean, sd: Math.sqrt(rows.reduce((t, r) => t + dmath.pow(r[a] - mean, 2), 0) / rows.length) };
});
const standard = (stats: ReturnType<typeof spreadOf>) => (u: number[]) => u.map((v, a) => (v - stats[a].mean) / stats[a].sd);
/** The mean and the spread of the observations the network was set on. */
export const TRAINED_ON = spreadOf(CORNERS.map((d) => recorded(d.x)));
/** The network of the corners, set for inputs brought to the scale above. */
const SCALED_NET = cutAt(1);
/** The observations of one unusual day: most of them from the same corner. */
export const BATCH: Sample[] = (() => {
  const pool = corners(9, 40);
  return [28, 4, 4, 4].flatMap((n, corner) => pool.slice(corner * 40, corner * 40 + n));
})();
export const BATCH_SPREAD = spreadOf(BATCH.map((d) => recorded(d.x)));
const FEEDS: Record<UnitsFix, (u: number[]) => number[]> = { raw: (u) => u, own: standard(BATCH_SPREAD), train: standard(TRAINED_ON) };

export const VEE = vee();

export type Trial = {
  data: Sample[];
  /** What the network answers at a place of the drawing. */
  answer: (x: number[]) => number;
  /** For the two problems with classes. */
  wrong: number[];
  /** The mean log-loss at the end, for the training; the mean squared error, for the vee. */
  loss: number;
};

const misses = (data: Sample[], answer: Trial["answer"]) => data.flatMap(({ x, y }, i) => ((answer(x) > 0 ? 1 : 0) === y ? [] : [i]));

const trials = memo((key): Trial => {
  const [id, value] = key.split(" ") as [ForwardId, string];
  if (id === "flat") {
    const { hidden, activation } = FLAT_RUNS[value as FlatFix];
    const run = train(CORNERS, CORNERS, "classification", { hidden, activation, seed: 1, epochs: FLAT_EPOCHS, eta: 0.03 });
    const answer = (x: number[]) => forward(run.net, x, activation).output;
    return { data: CORNERS, answer, wrong: misses(CORNERS, answer), loss: run.train[FLAT_EPOCHS] };
  }
  if (id === "units") {
    const feed = FEEDS[value as UnitsFix];
    const answer = (x: number[]) => forward(SCALED_NET, feed(recorded(x))).output;
    return { data: BATCH, answer, wrong: misses(BATCH, answer), loss: 0 };
  }
  const answer = (x: number[]) => apply(value as Final, forward(VEE_NET, x).output);
  return { data: VEE, answer, wrong: [], loss: VEE.reduce((t, d) => t + dmath.pow(answer(d.x) - d.y, 2), 0) / VEE.length };
});
export const trialRun = (id: ForwardId, k: ForwardKnobs): Trial => trials(`${id} ${k[id]}`);

const FEW = 1;
const CLOSE = 0.001;
const BROKEN: ForwardKnobs = { flat: "none", units: "raw", final: "relu" };

export const FORWARD_CHALLENGES: ForwardChallenge[] = [
  {
    id: "flat", name: tr("Des couches pour rien", "Layers for nothing"), offers: ["flat"], broken: BROKEN,
    goal: tr(`Changez le réseau pour qu’il se trompe sur ${FEW} observation au plus.`, `Change the network so that it gets at most ${FEW} observation wrong.`),
    story: () => {
      const { wrong, data } = trialRun("flat", BROKEN);
      return tr(`Un réseau à une couche cachée, sans fonction entre les couches. Après ${FLAT_EPOCHS} passages d’entraînement, il se trompe sur ${wrong.length} observations sur ${data.length}.`,
        `A network with one hidden layer, and no function between the layers. After ${FLAT_EPOCHS} training passes, it gets ${wrong.length} of ${data.length} observations wrong.`);
    },
    judge: (k) => {
      const { wrong, data, loss } = trialRun("flat", k);
      const met = wrong.length <= FEW;
      const { hidden, activation } = FLAT_RUNS[k.flat];
      return {
        measure: [tr("Observations mal classées", "Observations misclassified"), tr(`${wrong.length} sur ${data.length}`, `${wrong.length} of ${data.length}`)],
        figures: [
          [tr("Neurones cachés", "Hidden neurons"), hidden.join(tr(" puis ", " then "))],
          [tr("Fonction", "Function"), activation === "relu" ? "ReLU" : tr("aucune", "none")],
          [tr("Perte d’entraînement", "Training loss"), num(loss, 3)],
        ],
        repaired: met,
        status: repaired(met,
          tr("avec une ReLU, la couche cachée plie le plan et sépare les quatre coins.", "with a ReLU, the hidden layer folds the plane and separates the four corners."),
          tr("sans fonction, les couches se résument à une seule droite.", "with no function, the layers boil down to a single line.")),
      };
    },
  },
  {
    id: "units", name: tr("L’échelle oubliée", "The forgotten scale"), offers: ["units"], broken: BROKEN,
    goal: tr("Préparez les nouvelles observations pour que le réseau, déjà entraîné, les classe sans erreur.", "Prepare the new observations so that the already trained network classifies them without error."),
    story: () => {
      const { wrong, data } = trialRun("units", BROKEN);
      return tr(`Les nouvelles observations arrivent dans leurs unités d’origine, vers ${num(TRAINED_ON[0].mean, 0)}, alors que le réseau a appris sur des entrées centrées et réduites. Il en manque ${wrong.length} sur ${data.length}.`,
        `The new observations arrive in their original units, around ${num(TRAINED_ON[0].mean, 0)}, while the network learned on centered and scaled inputs. It misses ${wrong.length} of ${data.length}.`);
    },
    judge: (k) => {
      const { wrong, data } = trialRun("units", k);
      const met = wrong.length === 0;
      const used = k.units === "train" ? TRAINED_ON : k.units === "own" ? BATCH_SPREAD : null;
      return {
        measure: [tr("Observations mal classées", "Observations misclassified"), tr(`${wrong.length} sur ${data.length}`, `${wrong.length} of ${data.length}`)],
        figures: [
          [tr("Moyenne retirée à x₁", "Mean subtracted from x₁"), used ? num(used[0].mean, 1) : tr("aucune", "none")],
          [tr("Écart-type divisant x₁", "Standard deviation dividing x₁"), used ? num(used[0].sd, 1) : tr("aucun", "none")],
        ],
        repaired: met,
        status: repaired(met,
          tr("les mêmes nombres qu’à l’entraînement remettent chaque observation à sa place.", "the same numbers as in training put every observation back where it belongs."),
          tr("le réseau n’a de sens que sur des entrées préparées comme celles qu’il a vues.", "the network only makes sense on inputs prepared like the ones it has seen.")),
      };
    },
  },
  {
    id: "final", name: tr("La sortie écrasée", "The squashed output"), offers: ["final"], broken: BROKEN,
    goal: tr(`Choisissez la fonction de sortie pour que l’erreur quadratique moyenne passe sous ${num(CLOSE, 3)}.`, `Choose the output function so that the mean squared error falls below ${num(CLOSE, 3)}.`),
    story: () => {
      const { loss } = trialRun("final", BROKEN);
      return tr(`Les poids sont justes, mais une ReLU a été laissée à la sortie : toutes les réponses négatives deviennent 0, et l’erreur quadratique moyenne vaut ${num(loss, 4)}.`,
        `The weights are right, but a ReLU was left at the output: every negative answer becomes 0, and the mean squared error is ${num(loss, 4)}.`);
    },
    judge: (k) => {
      const { loss, data, answer } = trialRun("final", k);
      const met = loss <= CLOSE;
      const answers = data.map((d) => answer(d.x));
      return {
        measure: [tr("Erreur quadratique moyenne", "Mean squared error"), fixed(loss, 4)],
        figures: [[tr("Plus petite réponse", "Smallest answer"), num(Math.min(...answers), 2)], [tr("Plus grande réponse", "Largest answer"), num(Math.max(...answers), 2)]],
        repaired: met,
        status: repaired(met,
          tr("une sortie laissée telle quelle peut prendre toutes les valeurs.", "an output left as it is can take any value."),
          tr("la fonction de sortie interdit des valeurs que la cible prend.", "the output function rules out values the target takes.")),
      };
    },
  },
];
