import { repaired, type Challenge } from "../challenge";
import { sampleRows, type Row } from "../demos/cart";
import { chronological, errorsByK, history, r2, regressNearest, shuffled, standardiser } from "../demos/knn";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

// The broken neighbourhoods of the fiche, on the borrowers it opens with and on a history that drifts.

export const BORROWERS = { train: sampleRows("disk", 5, 200), test: sampleRows("disk", 905, 1000) };
export const HISTORY = history(3, 480);
export const TEST_SHARE = 0.25;
/** The factor by which one column is blown up when it is written in smaller units. */
export const UNITS = 1000;
const ERROR = 0.2; // share of new borrowers misclassified that counts as repaired
const MONTH_K = 5;
const percent = (v: number, digits = 1) => percentOf(v, digits);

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
    id: "one", name: tr("Un seul voisin", "A single neighbor"), offers: ["k"], broken: BASE,
    goal: tr(`Ramenez la part de nouveaux clients mal classés à ${percent(ERROR, 0)} au plus.`, `Bring the share of new clients misclassified down to ${percent(ERROR, 0)} at most.`),
    story: () => {
      const run = onMap("one", BASE);
      return tr(`Avec k = 1, aucun client d’entraînement n’est mal classé, mais ${percent(run.test)} des nouveaux le sont : chaque exception dessine son île.`,
        `With k = 1, no training client is misclassified, but ${percent(run.test)} of the new ones are: every exception draws its own island.`);
    },
    judge: (k) => {
      const run = onMap("one", k);
      const met = run.test <= ERROR;
      return {
        measure: [tr("Nouveaux clients mal classés", "New clients misclassified"), percent(run.test)],
        figures: [[tr("Sur l’entraînement", "On the training set"), percent(run.train)], [tr("Voisins consultés (k)", "Neighbors consulted (k)"), String(k.k)]],
        repaired: met,
        status: repaired(met, tr("assez de voisins pour que les exceptions ne décident plus seules.", "enough neighbors that the exceptions no longer decide alone."),
          k.k < 15 ? tr("trop peu de voisins : le vote suit le bruit.", "too few neighbors: the vote follows the noise.") : tr("trop de voisins : le vote écrase la forme des données.", "too many neighbors: the vote flattens the shape of the data.")),
      };
    },
  },
  {
    id: "units", name: tr("Des unités qui écrasent", "Units that swamp"), offers: ["standard", "k"], broken: { ...BASE, k: 15, standard: false },
    goal: tr(`La première colonne est écrite dans une unité ${UNITS} fois plus petite. Ramenez la part de nouveaux clients mal classés à ${percent(ERROR, 0)} au plus.`,
      `The first column is written in a unit ${UNITS} times smaller. Bring the share of new clients misclassified down to ${percent(ERROR, 0)} at most.`),
    story: () => {
      const run = onMap("units", { ...BASE, k: 15, standard: false });
      return tr(`Les écarts de la première colonne se comptent en centaines, ceux de la seconde en fractions : la distance ne voit plus que la première, et ${percent(run.test)} des nouveaux clients sont mal classés.`,
        `The gaps in the first column are counted in hundreds, those in the second in fractions: the distance sees only the first, and ${percent(run.test)} of the new clients are misclassified.`);
    },
    judge: (k) => {
      const run = onMap("units", k);
      const met = run.test <= ERROR;
      return {
        measure: [tr("Nouveaux clients mal classés", "New clients misclassified"), percent(run.test)],
        figures: [[tr("Colonnes", "Columns"), k.standard ? tr("standardisées", "standardized") : tr("telles qu’écrites", "as written")], [tr("Voisins consultés (k)", "Neighbors consulted (k)"), String(k.k)]],
        repaired: met,
        status: repaired(met, tr("chaque colonne pèse de nouveau dans la distance.", "each column counts in the distance again."),
          k.standard ? tr("les colonnes sont comparables : reste à choisir un k raisonnable.", "the columns are comparable: all that is left is to pick a reasonable k.") : tr("changer k n’y fait rien : une colonne écrase toujours l’autre.", "changing k does nothing: one column still swamps the other.")),
      };
    },
  },
  {
    id: "time", name: tr("Mélanger le temps", "Shuffling time"), offers: ["split"], broken: BASE,
    goal: tr("Mesurez ce que ce modèle vaudra sur les mois à venir.", "Measure what this model will be worth on the months to come."),
    story: () => tr(`${MONTH_K} voisins prédisent le niveau d’un indice à partir des prix et d’un taux. Les mois de test ont été tirés au hasard, et le R² vaut ${num(onTime(BASE).score, 3)}. Trop beau pour une prévision.`,
      `${MONTH_K} neighbors predict the level of an index from prices and a rate. The test months were drawn at random, and the R² is ${num(onTime(BASE).score, 3)}. Too good for a forecast.`),
    judge: (k) => {
      const run = onTime(k);
      const met = k.split === "time";
      return {
        measure: [tr("R² sur les mois de test", "R² on the test months"), num(run.score, 3)],
        figures: [[tr("Mois de test", "Test months"), k.split === "time" ? tr("les derniers", "the last ones") : tr("tirés au hasard", "drawn at random")]],
        repaired: met,
        status: repaired(met, tr("testé sur la suite, le modèle ne vaut rien : les voisins ne savent pas dépasser les niveaux déjà vus, et c’est le seul chiffre honnête.", "tested on what comes next, the model is worthless: neighbors cannot go beyond the levels already seen, and that is the only honest figure."),
          tr("chaque mois de test est entouré de mois d’entraînement presque identiques : le modèle recopie ses voisins dans le temps.", "every test month is surrounded by almost identical training months: the model copies its neighbors in time.")),
      };
    },
  },
];
