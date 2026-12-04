import { repaired, type Challenge } from "../challenge";
import { rebuildGap, rebuildOne, shapeCloud, trainAutoencoder, type Autoencoder } from "../demos/autoencoder";
import { pca, rebuildError } from "../demos/pca";
import { fr } from "../format";

// The broken autoencoders of the fiche, all on points that nearly follow a parabola.

/** The settings the two-dimensional demos train with. */
export const PLANE = { code: 1, hidden: 8, seed: 3, epochs: 300 };
export const POINT_COUNTS = [8, 12, 20, 40, 80, 160];
/** Points that do not follow the parabola. */
export const ANOMALIES: number[][] = [[0, 0.7], [0.3, 0.6], [-0.3, 0.8], [0.8, -0.45], [-0.8, -0.45], [0, 0.35]];
/** A point rebuilt further from itself than this raises an alarm: more than three times the noise of the data. */
export const ALARM = 0.2;
const GAIN = 0.5; // the error on new points, against PCA's
const HONEST = 1.5; // the error on new points, against the training error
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
  return Math.hypot(point[0] - back[0], point[1] - back[1]);
}

/** A training error can be tiny: said in words, rather than in the powers of ten of the shared format. */
const error3 = (v: number) => (v < 0.001 ? "moins de 0,001" : fr(v, 3));

const alarms = (net: Autoencoder, points: number[][]) => points.filter((p) => miss(net, p) > ALARM).length;

export const AUTO_CHALLENGES: AutoChallenge[] = [
  {
    id: "straight", name: "Sans activation", offers: ["bend"], broken: BASE,
    goal: "Sur de nouveaux points, faites deux fois moins d’erreur que la PCA.",
    story: () => {
      const run = autoRun("straight", BASE);
      return `Les points suivent une courbe, mais le réseau n’a aucune fonction d’activation. Son erreur sur de nouveaux points est de ${fr(rebuildGap(run.net, run.test), 3)}, celle de la PCA de ${fr(rebuildError(pca(run.train), run.test, 1), 3)} : il n’a rien fait de plus qu’une droite.`;
    },
    judge: (k) => {
      const run = autoRun("straight", k);
      const error = rebuildGap(run.net, run.test);
      const reference = rebuildError(pca(run.train), run.test, 1);
      const met = error < GAIN * reference;
      return {
        measure: ["Erreur sur de nouveaux points", fr(error, 3)],
        figures: [["PCA, 1 composante", fr(reference, 3)], ["Sur l’entraînement", fr(rebuildGap(run.net, run.train), 3)], ["Activation", k.bend ? "tanh" : "aucune"]],
        repaired: met,
        status: repaired(met, "avec une activation, le réseau se courbe et suit les points.", "sans activation, le réseau reste une projection sur une droite, comme la PCA."),
      };
    },
  },
  {
    id: "memorize", name: "Trop peu de points", offers: ["points"], broken: BASE,
    goal: `L’erreur sur de nouveaux points ne doit pas dépasser ${fr(HONEST, 1)} fois celle d’entraînement.`,
    story: () => {
      const run = autoRun("memorize", BASE);
      return `Avec ${BASE.points} points d’entraînement, l’erreur tombe à ${error3(rebuildGap(run.net, run.train))} sur ces points, mais vaut ${fr(rebuildGap(run.net, run.test), 3)} sur de nouveaux : le réseau les a appris par cœur.`;
    },
    judge: (k) => {
      const run = autoRun("memorize", k);
      const train = rebuildGap(run.net, run.train);
      const test = rebuildGap(run.net, run.test);
      const ratio = test / Math.max(train, 1e-6);
      const met = ratio <= HONEST;
      return {
        measure: ["Nouveaux points / entraînement", `× ${fr(ratio, 1)}`],
        figures: [["Sur l’entraînement", error3(train)], ["Sur de nouveaux points", fr(test, 3)], ["Points", String(k.points)]],
        repaired: met,
        status: repaired(met, "avec assez de points, l’erreur d’entraînement ne ment plus.", "l’erreur d’entraînement promet bien mieux que ce que le réseau fait ensuite : ajoutez des points."),
      };
    },
  },
  {
    id: "wide", name: "Un goulot trop large", offers: ["code"], broken: BASE,
    goal: `Servez-vous de l’erreur de reconstruction pour repérer au moins ${FOUND} des ${ANOMALIES.length} points anormaux, sans fausse alerte.`,
    story: () => {
      const run = autoRun("wide", BASE);
      return `Le goulot garde 2 nombres pour décrire des points qui en ont 2. Le réseau reconstruit presque tout, anomalies comprises : ${alarms(run.net, ANOMALIES)} sur ${ANOMALIES.length} déclenchent l’alerte.`;
    },
    judge: (k) => {
      const run = autoRun("wide", k);
      const found = alarms(run.net, ANOMALIES);
      const wrong = alarms(run.net, run.train);
      const met = found >= FOUND && wrong === 0;
      return {
        measure: ["Anomalies repérées", `${found} sur ${ANOMALIES.length}`],
        figures: [["Fausses alertes", `${wrong} sur ${run.train.length}`], ["Nombres gardés", String(k.code)], ["Seuil d’alerte", fr(ALARM, 2)]],
        repaired: met,
        status: repaired(met, "forcé de résumer en un nombre, le réseau ne sait reconstruire que ce qui ressemble aux données.", "un réseau qui peut tout recopier ne voit rien d’anormal : resserrez le goulot."),
      };
    },
  },
];
