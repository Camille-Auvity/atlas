import { repaired, type Challenge } from "../challenge";
import { sampleRows, type Row } from "../demos/cart";
import { chronological, errorsByK, history, r2, regressNearest, shuffled, standardiser } from "../demos/knn";
import { fr } from "../format";

// The broken neighbourhoods of the fiche, on the borrowers it opens with and on a history that drifts.

export const BORROWERS = { train: sampleRows("disk", 5, 200), test: sampleRows("disk", 905, 1000) };
export const HISTORY = history(3, 480);
export const TEST_SHARE = 0.25;
/** The factor by which one column is blown up when it is written in smaller units. */
export const UNITS = 1000;
const ERROR = 0.2; // share of new borrowers misclassified that counts as repaired
const MONTH_K = 5;
const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;

export type KnnKnobs = { k: number; standard: boolean; split: "random" | "time" };
export type KnnId = "one" | "units" | "time";
export type KnnChallenge = Challenge<KnnKnobs> & { id: KnnId; offers: (keyof KnnKnobs)[] };
const BASE: KnnKnobs = { k: 1, standard: true, split: "random" };

export type MapRun = { kind: "map"; k: number; train: number; test: number; /** How a borrower's two figures are written before distances are measured. */ view: (x: number[]) => number[] };
export type TimeRun = { kind: "time"; score: number; actual: number[]; /** A prediction for each test month, nothing for the others. */ predicted: (number | null)[] };

const asRecorded = (x: number[]) => x;
const stretched = (x: number[]) => [x[0] * UNITS, x[1]];
const rewrite = (rows: Row[], view: (x: number[]) => number[]) => rows.map((r) => ({ y: r.y, x: view(r.x) }));

function view(id: KnnId, standard: boolean): (x: number[]) => number[] {
  if (id !== "units") return asRecorded;
  if (!standard) return stretched;
  const scale = standardiser(rewrite(BORROWERS.train, stretched));
  return (x) => scale([{ y: 0, x: stretched(x) }])[0].x;
}

const runs = new Map<string, MapRun | TimeRun>();

function build(id: KnnId, k: KnnKnobs): MapRun | TimeRun {
  if (id === "time") {
    const split = k.split === "time" ? chronological(HISTORY, TEST_SHARE) : shuffled(HISTORY, TEST_SHARE, 4);
    const scale = standardiser(split.train);
    const train = scale(split.train);
    const guesses = scale(split.test).map((m) => regressNearest(train, m.x, MONTH_K));
    const at = new Map(split.test.map((m, i) => [m, guesses[i]]));
    return { kind: "time", score: r2(split.test.map((m) => m.y), guesses), actual: HISTORY.map((m) => m.y), predicted: HISTORY.map((m) => at.get(m) ?? null) };
  }
  const written = view(id, k.standard);
  const train = rewrite(BORROWERS.train, written);
  return { kind: "map", k: k.k, view: written, train: errorsByK(train, train, [k.k])[0], test: errorsByK(train, rewrite(BORROWERS.test, written), [k.k])[0] };
}

/** What a challenge draws and judges; each setting is computed once. */
export function knnRun(id: KnnId, k: KnnKnobs): MapRun | TimeRun {
  const key = id === "time" ? `${id} ${k.split}` : `${id} ${k.k} ${k.standard}`;
  let run = runs.get(key);
  if (!run) runs.set(key, (run = build(id, k)));
  return run;
}

const onMap = (id: KnnId, k: KnnKnobs) => knnRun(id, k) as MapRun;
const onTime = (k: KnnKnobs) => knnRun("time", k) as TimeRun;

export const KNN_CHALLENGES: KnnChallenge[] = [
  {
    id: "one", name: "Un seul voisin", offers: ["k"], broken: BASE,
    goal: `Ramenez la part de nouveaux clients mal classés à ${percent(ERROR, 0)} au plus.`,
    story: () => {
      const run = onMap("one", BASE);
      return `Avec k = 1, aucun client d’entraînement n’est mal classé, mais ${percent(run.test)} des nouveaux le sont : chaque exception dessine son île.`;
    },
    judge: (k) => {
      const run = onMap("one", k);
      const met = run.test <= ERROR;
      return {
        measure: ["Nouveaux clients mal classés", percent(run.test)],
        figures: [["Sur l’entraînement", percent(run.train)], ["Voisins consultés (k)", String(k.k)]],
        repaired: met,
        status: repaired(met, "assez de voisins pour que les exceptions ne décident plus seules.",
          k.k < 15 ? "trop peu de voisins : le vote suit le bruit." : "trop de voisins : le vote écrase la forme des données."),
      };
    },
  },
  {
    id: "units", name: "Des unités qui écrasent", offers: ["standard", "k"], broken: { ...BASE, k: 15, standard: false },
    goal: `La première colonne est écrite dans une unité ${UNITS} fois plus petite. Ramenez la part de nouveaux clients mal classés à ${percent(ERROR, 0)} au plus.`,
    story: () => {
      const run = onMap("units", { ...BASE, k: 15, standard: false });
      return `Les écarts de la première colonne se comptent en centaines, ceux de la seconde en fractions : la distance ne voit plus que la première, et ${percent(run.test)} des nouveaux clients sont mal classés.`;
    },
    judge: (k) => {
      const run = onMap("units", k);
      const met = run.test <= ERROR;
      return {
        measure: ["Nouveaux clients mal classés", percent(run.test)],
        figures: [["Colonnes", k.standard ? "standardisées" : "telles qu’écrites"], ["Voisins consultés (k)", String(k.k)]],
        repaired: met,
        status: repaired(met, "chaque colonne pèse de nouveau dans la distance.",
          k.standard ? "les colonnes sont comparables : reste à choisir un k raisonnable." : "changer k n’y fait rien : une colonne écrase toujours l’autre."),
      };
    },
  },
  {
    id: "time", name: "Mélanger le temps", offers: ["split"], broken: BASE,
    goal: "Mesurez ce que ce modèle vaudra sur les mois à venir.",
    story: () => `${MONTH_K} voisins prédisent le niveau d’un indice à partir des prix et d’un taux. Les mois de test ont été tirés au hasard, et le R² vaut ${fr(onTime(BASE).score, 3)}. Trop beau pour une prévision.`,
    judge: (k) => {
      const run = onTime(k);
      const met = k.split === "time";
      return {
        measure: ["R² sur les mois de test", fr(run.score, 3)],
        figures: [["Mois de test", k.split === "time" ? "les derniers" : "tirés au hasard"]],
        repaired: met,
        status: repaired(met, "testé sur la suite, le modèle ne vaut rien : les voisins ne savent pas dépasser les niveaux déjà vus, et c’est le seul chiffre honnête.",
          "chaque mois de test est entouré de mois d’entraînement presque identiques : le modèle recopie ses voisins dans le temps."),
      };
    },
  },
];
