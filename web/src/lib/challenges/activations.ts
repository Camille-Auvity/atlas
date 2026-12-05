import { repaired, type Challenge } from "../challenge";
import { constantLoss, DATA, EPOCHS, GOAL, LATE, outcome, slopes, start, WIDTH, type Fn } from "../demos/activations";
import { fr } from "../format";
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

export const percent = (share: number) => `${fr(100 * share, 1)} %`;
/** The share of points marked outside: what answering « dehors » everywhere gets right. */
const OUTSIDE = DATA.filter((d) => d.y === 0).length / DATA.length;
const lossText = (v: number) => (Number.isFinite(v) ? fr(v) : "explose");

function judge(id: keyof typeof SEEDS, knobs: ActKnobs) {
  const { losses, right, silent } = run(id, knobs);
  const loss = losses[EPOCHS];
  const met = right >= GOAL;
  const notYet = !Number.isFinite(loss)
    ? "la descente explose, les nombres n’en sont plus."
    : right <= OUTSIDE
      ? "le réseau ne fait pas mieux que de répondre « dehors » partout."
      : `${percent(right)} de points bien classés en moyenne : il en faut ${Math.round(100 * GOAL)} %.`;
  const figures: [string, string][] = [["Perte à la dernière époque", lossText(loss)], ["Perte d’une réponse toujours identique", fr(constantLoss(DATA))]];
  if (id === "dead" && (knobs.fn === "relu" || knobs.fn === "leaky")) figures.push([`Neurones jamais positifs, couche ${DEPTH}`, `${silent[DEPTH - 1]} sur ${WIDTH}`]);
  return {
    measure: [`Points bien classés, ${LATE} dernières époques`, percent(right)] as [string, string],
    figures,
    repaired: met,
    status: repaired(met, `${percent(right)} des points sont bien classés, en moyenne sur les ${LATE} dernières époques.`, notYet),
  };
}

const goal = `Gardez les ${DEPTH} couches et classez bien au moins ${Math.round(100 * GOAL)} % des points, en moyenne sur les ${LATE} dernières des ${EPOCHS} époques.`;

export const ACT_CHALLENGES: ActChallenge[] = [
  {
    id: "deep",
    name: "La sigmoïde en profondeur",
    goal,
    broken: BROKEN.deep,
    story: () => {
      const found = slopes(start(DEPTH, BROKEN.deep.scale, SEEDS.deep), DATA, "sigmoid");
      const { scale, rate } = BROKEN.deep;
      const alone = outcome("sigmoid", 1, scale, rate, SEEDS.deep).right;
      return `${DEPTH} couches de sigmoïdes, ${EPOCHS} époques à η = ${String(rate).replace(".", ",")} : le réseau classe bien ${percent(run("deep", BROKEN.deep).right)} des points, exactement ce qu’on obtient en répondant « dehors » à tous. Avec les mêmes réglages, une seule couche en classe bien ${percent(alone)}. Au départ, la première couche reçoit une pente ${timesText(found[0], found[DEPTH - 1])} que la sixième.`;
    },
    judge: (k) => judge("deep", k),
  },
  {
    id: "dead",
    name: "La couche qui meurt",
    goal,
    broken: BROKEN.dead,
    story: () => {
      const { silent } = run("dead", BROKEN.dead);
      return `ReLU, ${DEPTH} couches, avec un tirage des poids de départ qui tourne mal : à la fin, les ${silent[DEPTH - 1]} neurones de la dernière couche cachée ne sont positifs pour aucun des ${DATA.length} points. Ils répondent 0 partout, et plus aucune correction ne remonte à travers eux.`;
    },
    judge: (k) => judge("dead", k),
  },
  {
    id: "weights",
    name: "Des poids trop timides",
    goal,
    broken: BROKEN.weights,
    story: () =>
      `${DEPTH} couches de tanh, des poids de départ tout petits (c = 0,2) : à l’aller le signal rétrécit de couche en couche, au retour la correction aussi. Au bout de ${EPOCHS} époques, ${percent(run("weights", BROKEN.weights).right)} des points sont bien classés.`,
    judge: (k) => judge("weights", k),
  },
];
