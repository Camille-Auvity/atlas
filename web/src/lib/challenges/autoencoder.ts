import { repaired, type Challenge } from "../challenge";
import { rebuildGap, rebuildOne, shapeCloud, trainAutoencoder, type Autoencoder } from "../demos/autoencoder";
import { pca, rebuildError } from "../demos/pca";
import { num, tiny } from "../format";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// The broken autoencoders of the fiche, all on points that nearly follow a parabola.

/** The settings the two-dimensional demos train with. */
export const PLANE = { code: 1, hidden: 8, seed: 3, epochs: 300 };
export const POINT_COUNTS = [8, 12, 20, 40, 80, 160];
/** Points that do not follow the parabola. */
export const ANOMALIES: number[][] = [[0, 0.7], [0.3, 0.6], [-0.3, 0.8], [0.8, -0.45], [-0.8, -0.45], [0, 0.35]];
/** A point rebuilt further from itself than this raises an alarm: more than three times the noise of the data. */
export const ALARM = 0.2;
const GAIN = 0.5; // the error on new points, against PCA's
export const HONEST = 1.5; // the error on new points, against the training error
const FOUND = 5;

export type AutoKnobs = { bend: boolean; points: number; code: number };
export type AutoId = "straight" | "memorize" | "wide";
export type AutoChallenge = Challenge<AutoKnobs> & { id: AutoId; offers: (keyof AutoKnobs)[] };
const BASE: AutoKnobs = { bend: false, points: 8, code: 2 };

export type AutoRun = { train: number[][]; test: number[][]; net: Autoencoder };
const runs = new Map<string, AutoRun>();

function build(id: AutoId, k: AutoKnobs): AutoRun {
  if (id === "memorize") {
    const train = shapeCloud("bend", 5, k.points);
    // The same number of weight updates whatever the number of points.
    const net = trainAutoencoder(train, { ...PLANE, epochs: Math.round(36000 / k.points), batch: Math.min(16, k.points), bend: true }).net;
    return { train, test: shapeCloud("bend", 99, 300), net };
  }
  const train = shapeCloud("bend", 1, 120);
  const options = id === "straight" ? { ...PLANE, bend: k.bend } : { ...PLANE, seed: 1, code: k.code, bend: true };
  return { train, test: shapeCloud("bend", 2, 200), net: trainAutoencoder(train, options).net };
}

/** What a challenge draws and judges; each setting is trained once. */
export function autoRun(id: AutoId, k: AutoKnobs): AutoRun {
  const key = id === "straight" ? `${id} ${k.bend}` : id === "memorize" ? `${id} ${k.points}` : `${id} ${k.code}`;
  let run = runs.get(key);
  if (!run) runs.set(key, (run = build(id, k)));
  return run;
}

/** How far a point is from the version the network rebuilds. */
export function miss(net: Autoencoder, point: number[]): number {
  const back = rebuildOne(net, point);
  return dmath.hypot(point[0] - back[0], point[1] - back[1]);
}

const alarms = (net: Autoencoder, points: number[][]) => points.filter((p) => miss(net, p) > ALARM).length;

export const AUTO_CHALLENGES: AutoChallenge[] = [
  {
    id: "straight", name: tr("Sans activation", "No activation"), offers: ["bend"], broken: BASE,
    goal: tr("Sur de nouveaux points, faites deux fois moins d’erreur que la PCA.", "On new points, make half the error of PCA."),
    story: () => {
      const run = autoRun("straight", BASE);
      const mine = num(rebuildGap(run.net, run.test), 3);
      const reference = num(rebuildError(pca(run.train), run.test, 1), 3);
      return tr(
        `Les points suivent une courbe, mais le réseau n’a aucune fonction d’activation. Son erreur sur de nouveaux points est de ${mine}, celle de la PCA de ${reference} : il n’a rien fait de plus qu’une droite.`,
        `The points follow a curve, but the network has no activation function. Its error on new points is ${mine}, PCA’s is ${reference}: it has done nothing more than a straight line.`,
      );
    },
    judge: (k) => {
      const run = autoRun("straight", k);
      const error = rebuildGap(run.net, run.test);
      const reference = rebuildError(pca(run.train), run.test, 1);
      const met = error < GAIN * reference;
      return {
        measure: [tr("Erreur sur de nouveaux points", "Error on new points"), num(error, 3)],
        figures: [[tr("PCA, 1 composante", "PCA, 1 component"), num(reference, 3)], [tr("Sur l’entraînement", "On the training set"), num(rebuildGap(run.net, run.train), 3)], [tr("Activation", "Activation"), k.bend ? "tanh" : tr("aucune", "none")]],
        repaired: met,
        status: repaired(met, tr("avec une activation, le réseau se courbe et suit les points.", "with an activation, the network bends and follows the points."), tr("sans activation, le réseau reste une projection sur une droite, comme la PCA.", "without an activation, the network stays a projection onto a line, like PCA.")),
      };
    },
  },
  {
    id: "memorize", name: tr("Trop peu de points", "Too few points"), offers: ["points"], broken: BASE,
    goal: tr(`L’erreur sur de nouveaux points ne doit pas dépasser ${num(HONEST, 1)} fois celle d’entraînement.`, `The error on new points must not exceed ${num(HONEST, 1)} times the training error.`),
    story: () => {
      const run = autoRun("memorize", BASE);
      const seen = tiny(rebuildGap(run.net, run.train));
      const fresh = num(rebuildGap(run.net, run.test), 3);
      return tr(
        `Avec ${BASE.points} points d’entraînement, l’erreur tombe à ${seen} sur ces points, mais vaut ${fresh} sur de nouveaux : le réseau les a appris par cœur.`,
        `With ${BASE.points} training points, the error drops to ${seen} on those points but is ${fresh} on new ones: the network has memorized them.`,
      );
    },
    judge: (k) => {
      const run = autoRun("memorize", k);
      const train = rebuildGap(run.net, run.train);
      const test = rebuildGap(run.net, run.test);
      const ratio = test / Math.max(train, 1e-6);
      const met = ratio <= HONEST;
      return {
        measure: [tr("Nouveaux points / entraînement", "New points / training"), `× ${num(ratio, 1)}`],
        figures: [[tr("Sur l’entraînement", "On the training set"), tiny(train)], [tr("Sur de nouveaux points", "On new points"), num(test, 3)], [tr("Points", "Points"), String(k.points)]],
        repaired: met,
        status: repaired(met, tr("avec assez de points, l’erreur d’entraînement ne ment plus.", "with enough points, the training error no longer lies."), tr("l’erreur d’entraînement promet bien mieux que ce que le réseau fait ensuite : ajoutez des points.", "the training error promises far more than the network delivers afterward: add points.")),
      };
    },
  },
  {
    id: "wide", name: tr("Un goulot trop large", "A bottleneck too wide"), offers: ["code"], broken: BASE,
    goal: tr(`Servez-vous de l’erreur de reconstruction pour repérer au moins ${FOUND} des ${ANOMALIES.length} points anormaux, sans fausse alerte.`, `Use the reconstruction error to spot at least ${FOUND} of the ${ANOMALIES.length} abnormal points, with no false alarm.`),
    story: () => {
      const run = autoRun("wide", BASE);
      const raised = alarms(run.net, ANOMALIES);
      return tr(
        `Le goulot garde 2 nombres pour décrire des points qui en ont 2. Le réseau reconstruit presque tout, anomalies comprises : ${raised} sur ${ANOMALIES.length} déclenchent l’alerte.`,
        `The bottleneck keeps 2 numbers to describe points that have 2. The network rebuilds almost everything, anomalies included: ${raised} of ${ANOMALIES.length} set off the alarm.`,
      );
    },
    judge: (k) => {
      const run = autoRun("wide", k);
      const found = alarms(run.net, ANOMALIES);
      const wrong = alarms(run.net, run.train);
      const met = found >= FOUND && wrong === 0;
      return {
        measure: [tr("Anomalies repérées", "Anomalies spotted"), tr(`${found} sur ${ANOMALIES.length}`, `${found} of ${ANOMALIES.length}`)],
        figures: [[tr("Fausses alertes", "False alarms"), tr(`${wrong} sur ${run.train.length}`, `${wrong} of ${run.train.length}`)], [tr("Nombres gardés", "Numbers kept"), String(k.code)], [tr("Seuil d’alerte", "Alarm threshold"), num(ALARM, 2)]],
        repaired: met,
        status: repaired(met, tr("forcé de résumer en un nombre, le réseau ne sait reconstruire que ce qui ressemble aux données.", "forced to sum up in one number, the network can only rebuild what looks like the data."), tr("un réseau qui peut tout recopier ne voit rien d’anormal : resserrez le goulot.", "a network that can copy everything sees nothing abnormal: narrow the bottleneck.")),
      };
    },
  },
];
