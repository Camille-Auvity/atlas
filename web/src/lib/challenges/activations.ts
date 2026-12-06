import { repaired, type Challenge } from "../challenge";
import { constantLoss, DATA, EPOCHS, GOAL, LATE, outcome, slopes, start, WIDTH, type Fn } from "../demos/activations";
import { num, percentOf } from "../format";
import { tr } from "../i18n";
import { timesText } from "../times";

export { timesText };

// The three broken deep networks. Each starts in a state that learns nothing;
// whether the reader has repaired it is computed, never declared.

export type ActKnobs = { fn: Fn; scale: number; rate: number };

/** The sizes of starting weights offered: standard deviation scale / √(number of inputs). */
export const SCALES = [0.2, 0.5, 1, Math.SQRT2, 3, 6];
export const RATES = [0.01, 0.03, 0.1, 0.3];
export const DEPTH = 6;

const SEEDS = { deep: 5, dead: 2, weights: 5 };
export const BROKEN: Record<keyof typeof SEEDS, ActKnobs> = {
  deep: { fn: "sigmoid", scale: 1, rate: 0.3 },
  dead: { fn: "relu", scale: Math.SQRT2, rate: 0.1 },
  weights: { fn: "tanh", scale: 0.2, rate: 0.1 },
};

export type ActChallenge = Challenge<ActKnobs> & { id: keyof typeof SEEDS };

export const run = (id: keyof typeof SEEDS, { fn, scale, rate }: ActKnobs) => outcome(fn, DEPTH, scale, rate, SEEDS[id]);

export const percent = (share: number) => percentOf(share, 1);
/** The share of points marked outside: what answering « dehors » everywhere gets right. */
const OUTSIDE = DATA.filter((d) => d.y === 0).length / DATA.length;
const lossText = (v: number) => (Number.isFinite(v) ? num(v) : tr("explose", "blows up"));

function judge(id: keyof typeof SEEDS, knobs: ActKnobs) {
  const { losses, right, silent } = run(id, knobs);
  const loss = losses[EPOCHS];
  const met = right >= GOAL;
  const notYet = !Number.isFinite(loss)
    ? tr("la descente explose, les nombres n’en sont plus.", "the descent blows up, the numbers are no longer numbers.")
    : right <= OUTSIDE
      ? tr("le réseau ne fait pas mieux que de répondre « dehors » partout.", "the network does no better than answering “outside” everywhere.")
      : tr(`${percent(right)} de points bien classés en moyenne : il en faut ${Math.round(100 * GOAL)} %.`, `${percent(right)} of points correctly classified on average: it needs ${Math.round(100 * GOAL)}%.`);
  const figures: [string, string][] = [[tr("Perte à la dernière époque", "Loss at the last epoch"), lossText(loss)], [tr("Perte d’une réponse toujours identique", "Loss of an always-identical answer"), num(constantLoss(DATA))]];
  if (id === "dead" && (knobs.fn === "relu" || knobs.fn === "leaky")) figures.push([tr(`Neurones jamais positifs, couche ${DEPTH}`, `Neurons never positive, layer ${DEPTH}`), tr(`${silent[DEPTH - 1]} sur ${WIDTH}`, `${silent[DEPTH - 1]} of ${WIDTH}`)]);
  return {
    measure: [tr(`Points bien classés, ${LATE} dernières époques`, `Points correctly classified, last ${LATE} epochs`), percent(right)] as [string, string],
    figures,
    repaired: met,
    status: repaired(met, tr(`${percent(right)} des points sont bien classés, en moyenne sur les ${LATE} dernières époques.`, `${percent(right)} of the points are correctly classified, on average over the last ${LATE} epochs.`), notYet),
  };
}

const goal = tr(`Gardez les ${DEPTH} couches et classez bien au moins ${Math.round(100 * GOAL)} % des points, en moyenne sur les ${LATE} dernières des ${EPOCHS} époques.`,
  `Keep the ${DEPTH} layers and classify at least ${Math.round(100 * GOAL)}% of the points correctly, on average over the last ${LATE} of the ${EPOCHS} epochs.`);

export const ACT_CHALLENGES: ActChallenge[] = [
  {
    id: "deep",
    name: tr("La sigmoïde en profondeur", "The sigmoid in depth"),
    goal,
    broken: BROKEN.deep,
    story: () => {
      const found = slopes(start(DEPTH, BROKEN.deep.scale, SEEDS.deep), DATA, "sigmoid");
      const { scale, rate } = BROKEN.deep;
      const alone = outcome("sigmoid", 1, scale, rate, SEEDS.deep).right;
      const eta = num(rate, 1);
      return tr(`${DEPTH} couches de sigmoïdes, ${EPOCHS} époques à η = ${eta} : le réseau classe bien ${percent(run("deep", BROKEN.deep).right)} des points, exactement ce qu’on obtient en répondant « dehors » à tous. Avec les mêmes réglages, une seule couche en classe bien ${percent(alone)}. Au départ, la première couche reçoit une pente ${timesText(found[0], found[DEPTH - 1])} que la sixième.`,
        `${DEPTH} layers of sigmoids, ${EPOCHS} epochs at η = ${eta}: the network classifies ${percent(run("deep", BROKEN.deep).right)} of the points correctly, exactly what you get by answering “outside” for all of them. With the same settings, a single layer classifies ${percent(alone)} correctly. At the start, the first layer receives a slope ${timesText(found[0], found[DEPTH - 1])} than the sixth.`);
    },
    judge: (k) => judge("deep", k),
  },
  {
    id: "dead",
    name: tr("La couche qui meurt", "The layer that dies"),
    goal,
    broken: BROKEN.dead,
    story: () => {
      const { silent } = run("dead", BROKEN.dead);
      return tr(`ReLU, ${DEPTH} couches, avec un tirage des poids de départ qui tourne mal : à la fin, les ${silent[DEPTH - 1]} neurones de la dernière couche cachée ne sont positifs pour aucun des ${DATA.length} points. Ils répondent 0 partout, et plus aucune correction ne remonte à travers eux.`,
        `ReLU, ${DEPTH} layers, with a draw of the starting weights that goes wrong: at the end, the ${silent[DEPTH - 1]} neurons of the last hidden layer are positive for none of the ${DATA.length} points. They answer 0 everywhere, and no correction comes back up through them any more.`);
    },
    judge: (k) => judge("dead", k),
  },
  {
    id: "weights",
    name: tr("Des poids trop timides", "Weights that are too timid"),
    goal,
    broken: BROKEN.weights,
    story: () =>
      tr(`${DEPTH} couches de tanh, des poids de départ tout petits (c = ${num(0.2, 1)}) : à l’aller le signal rétrécit de couche en couche, au retour la correction aussi. Au bout de ${EPOCHS} époques, ${percent(run("weights", BROKEN.weights).right)} des points sont bien classés.`,
        `${DEPTH} layers of tanh, tiny starting weights (c = ${num(0.2, 1)}): on the way forward the signal shrinks from layer to layer, and on the way back so does the correction. After ${EPOCHS} epochs, ${percent(run("weights", BROKEN.weights).right)} of the points are correctly classified.`),
    judge: (k) => judge("weights", k),
  },
];
