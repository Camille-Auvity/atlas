import { repaired, type Challenge } from "../challenge";
import type { Row } from "../demos/cart";
import { standardiser } from "../demos/knn";
import { clouds, decision, fitSvm, marginWidth, svmError, type Kernel, type Svm } from "../demos/svm";
import { num, percentOf } from "../format";
import { BORROWERS } from "./knn";
import { LOCALE, tr } from "../i18n";

// The clients of the fiche's three machines, and the three machines it breaks.

/** The price of an intrusion that leaves none standing: a hard margin. */
export const HARD = 1000;
export const SEPARABLE = clouds(2, 40, 0.1, 0.06);
export const OVERLAP = { train: clouds(11, 120, 0.16, 0), test: clouds(911, 2000, 0.16, 0) };
export const C_VALUES = [0.1, 0.3, 1, 3, 10, 30, 100];

/** The disk of the nearest neighbours, each column standardised as the training clients measure it. */
const scale = standardiser(BORROWERS.train);
export const standardised = (x: number[]): number[] => scale([{ y: 0, x }])[0].x;
const DISK = { train: scale(BORROWERS.train), test: scale(BORROWERS.test) };
export const KERNEL_C = 1;
export const GAMMAS = [0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100, 300];

/** One client of the opposite kind written into a clean file. */
const MISLABELLED: Row[] = [...clouds(1, 40, 0.1, 0.06), { x: [0.42, 0.44], y: 1 }];
const FRESH = clouds(901, 2000, 0.1, 0.06);
export const PRICES = [0.1, 0.3, 1, 3, 10, 30, 100, 1000, 10000];
/** Overlapping clouds in which one defaulter in eight is kept. */
const rare = (seed: number, n: number) => clouds(seed, n, 0.16, 0).filter((r, i) => r.y === 0 || i % 16 === 1);
const RARE = { train: rare(21, 400), test: rare(921, 8000) };
const RARE_C = 0.1;
export const WEIGHTS = { min: 1, max: 30 };
const GAMMA_C = 10;

const MISLABEL_ERROR = 0.01;
const GAMMA_ERROR = 0.17;
const CAUGHT = 0.7;
const REFUSED = 0.1;

const percent = percentOf;
/** A setting taken from a list of round values, as one writes it. */
export const round = (v: number): string => v.toLocaleString(LOCALE);

function once<T>(): (key: string, build: () => T) => T {
  const kept = new Map<string, T>();
  return (key, build) => {
    let value = kept.get(key);
    if (value === undefined) kept.set(key, (value = build()));
    return value;
  };
}

// The widest strip, and what one more client does to it.

const separated = fitSvm(SEPARABLE, { kind: "linear" }, HARD);

export function marginRun(client: number[], y: 0 | 1) {
  const rows: Row[] = [...SEPARABLE, { x: client, y }];
  const model = fitSvm(rows, { kind: "linear" }, HARD);
  return {
    rows, model, base: separated,
    /** Whether the new client is one of the rows the boundary is made of. */
    own: model.support.some((s) => s.index === SEPARABLE.length),
    wrong: (decision(model, client) > 0 ? 1 : 0) !== y,
    width: marginWidth(model),
    without: marginWidth(separated),
  };
}

// The price of an intrusion.

export type SoftRun = { model: Svm; width: number; intruders: number; train: number; test: number };
const soft = once<SoftRun>();

export const softRun = (C: number): SoftRun => soft(String(C), () => {
  const model = fitSvm(OVERLAP.train, { kind: "linear" }, C);
  return {
    model,
    width: marginWidth(model),
    intruders: OVERLAP.train.filter((r) => (r.y === 1 ? 1 : -1) * decision(model, r.x) < 0.99).length,
    train: svmError(model, OVERLAP.train),
    test: svmError(model, OVERLAP.test),
  };
});

// The kernels, on the disk.

export type KernelRun = { model: Svm; /** The score of a client as recorded, before standardising. */ field: (x: number[]) => number; train: number; test: number };
const kernels = once<KernelRun>();

function onDisk(kernel: Kernel, C: number): KernelRun {
  return kernels(`${JSON.stringify(kernel)} ${C}`, () => {
    const model = fitSvm(DISK.train, kernel, C);
    return { model, field: (x) => decision(model, standardised(x)), train: svmError(model, DISK.train), test: svmError(model, DISK.test) };
  });
}

export const kernelRun = (kernel: Kernel): KernelRun => onDisk(kernel, KERNEL_C);

// The broken machines.

export type SvmKnobs = { C: number; gamma: number; weight: number };
export type SvmId = "mislabel" | "gamma" | "rare";
export type SvmChallenge = Challenge<SvmKnobs> & { id: SvmId; offers: (keyof SvmKnobs)[] };
const BASE: SvmKnobs = { C: 10000, gamma: 100, weight: WEIGHTS.min };

export type SvmRun = {
  rows: Row[]; model: Svm; field: (x: number[]) => number;
  train: number; test: number;
  /** Among new clients: the share of defaulters flagged, and of good clients refused. */
  caught: number; refused: number;
};
const broken = once<SvmRun>();

const flagged = (model: Svm, rows: Row[]) => rows.filter((r) => decision(model, r.x) > 0).length / rows.length;

function plain(rows: Row[], fresh: Row[], C: number, weight: number): SvmRun {
  const model = fitSvm(rows, { kind: "linear" }, C, weight);
  return {
    rows, model, field: (x) => decision(model, x),
    train: svmError(model, rows), test: svmError(model, fresh),
    caught: flagged(model, fresh.filter((r) => r.y === 1)), refused: flagged(model, fresh.filter((r) => r.y === 0)),
  };
}

/** What a challenge draws and judges; each setting is computed once. */
export function svmRun(id: SvmId, k: SvmKnobs): SvmRun {
  if (id === "mislabel") return broken(`mislabel ${k.C}`, () => plain(MISLABELLED, FRESH, k.C, 1));
  if (id === "rare") return broken(`rare ${k.weight}`, () => plain(RARE.train, RARE.test, RARE_C, k.weight));
  return broken(`gamma ${k.gamma}`, () => {
    const run = onDisk({ kind: "rbf", gamma: k.gamma }, GAMMA_C);
    return { ...run, rows: BORROWERS.train, caught: NaN, refused: NaN };
  });
}

export const SVM_CHALLENGES: SvmChallenge[] = [
  {
    id: "mislabel", name: tr("Un client mal étiqueté", "A mislabeled client"), offers: ["C"], broken: BASE,
    goal: tr(`Un seul client porte la mauvaise étiquette. Ramenez la part de nouveaux clients mal classés à ${percent(MISLABEL_ERROR, 0)} au plus.`, `A single client carries the wrong label. Bring the share of new clients misclassified down to ${percent(MISLABEL_ERROR, 0)} at most.`),
    story: () => {
      const run = svmRun("mislabel", BASE);
      return tr(
        `Avec C = ${round(BASE.C)}, aucune intrusion n’est tolérée : la bande vide se réduit à ${num(marginWidth(run.model), 3)} pour contourner un seul client, et ${percent(run.test)} des nouveaux sont mal classés.`,
        `With C = ${round(BASE.C)}, no intrusion is tolerated: the empty strip shrinks to ${num(marginWidth(run.model), 3)} to get around a single client, and ${percent(run.test)} of the new ones are misclassified.`,
      );
    },
    judge: (k) => {
      const run = svmRun("mislabel", k);
      const met = run.test <= MISLABEL_ERROR;
      return {
        measure: [tr("Nouveaux clients mal classés", "New clients misclassified"), percent(run.test)],
        figures: [[tr("Largeur de la marge", "Margin width"), num(marginWidth(run.model), 3)], [tr("Prix d’une intrusion (C)", "Price of an intrusion (C)"), round(k.C)]],
        repaired: met,
        status: repaired(met, tr("la bande redevient large : une seule exception ne la dicte plus.", "the strip is wide again: a single exception no longer dictates it."),
          k.C < 1 ? tr("prix trop bas : la frontière ne tient plus compte des clients.", "price too low: the boundary no longer takes the clients into account.") : tr("prix trop élevé : la frontière se tord pour une seule étiquette fausse.", "price too high: the boundary twists for a single wrong label.")),
      };
    },
  },
  {
    id: "gamma", name: tr("Une île par client", "An island per client"), offers: ["gamma"], broken: BASE,
    goal: tr(`Ramenez la part de nouveaux clients mal classés à ${percent(GAMMA_ERROR, 0)} au plus.`, `Bring the share of new clients misclassified down to ${percent(GAMMA_ERROR, 0)} at most.`),
    story: () => {
      const run = svmRun("gamma", BASE);
      return tr(
        `Avec γ = ${round(BASE.gamma)}, le noyau gaussien ne voit pas plus loin que le bout de son nez : ${percent(run.train)} d’erreur sur l’entraînement, ${percent(run.test)} sur les nouveaux clients.`,
        `With γ = ${round(BASE.gamma)}, the Gaussian kernel cannot see past the end of its nose: ${percent(run.train)} error on the training set, ${percent(run.test)} on new clients.`,
      );
    },
    judge: (k) => {
      const run = svmRun("gamma", k);
      const met = run.test <= GAMMA_ERROR;
      return {
        measure: [tr("Nouveaux clients mal classés", "New clients misclassified"), percent(run.test)],
        figures: [[tr("Sur l’entraînement", "On the training set"), percent(run.train)], [tr("Vecteurs de support", "Support vectors"), tr(`${run.model.support.length} sur ${run.rows.length}`, `${run.model.support.length} of ${run.rows.length}`)]],
        repaired: met,
        status: repaired(met, tr("chaque client pèse sur son voisinage, et la frontière retrouve la forme du disque.", "each client weighs on its neighborhood, and the boundary finds the shape of the disk again."),
          k.gamma < 0.1 ? tr("noyau trop large : la frontière ne sait plus se courber.", "kernel too wide: the boundary can no longer bend.") : tr("noyau trop étroit : chaque client garde son île.", "kernel too narrow: each client keeps its island.")),
      };
    },
  },
  {
    id: "rare", name: tr("Les défauts ignorés", "Defaults ignored"), offers: ["weight"], broken: BASE,
    goal: tr(`Détectez au moins ${percent(CAUGHT, 0)} des défauts sans refuser plus de ${percent(REFUSED, 0)} des bons clients.`, `Detect at least ${percent(CAUGHT, 0)} of the defaults without refusing more than ${percent(REFUSED, 0)} of the good clients.`),
    story: () => {
      const run = svmRun("rare", BASE);
      return tr(
        `Les défauts sont rares. La machine ne se trompe que sur ${percent(run.test)} des nouveaux clients, parce qu’elle ne refuse personne.`,
        `Defaults are rare. The machine is wrong on only ${percent(run.test)} of new clients, because it refuses no one.`,
      );
    },
    judge: (k) => {
      const run = svmRun("rare", k);
      const met = run.caught >= CAUGHT && run.refused <= REFUSED;
      return {
        measure: [tr("Défauts détectés", "Defaults detected"), percent(run.caught, 0)],
        figures: [[tr("Bons clients refusés", "Good clients refused"), percent(run.refused)], [tr("Prix d’une intrusion d’un défaut", "Price of a defaulter’s intrusion"), `× ${k.weight}`]],
        repaired: met,
        status: repaired(met, tr("un défaut qui passe coûte assez cher pour que la frontière se déplace.", "a default that slips through costs enough for the boundary to move."),
          run.refused > REFUSED ? tr("trop de bons clients refusés : le poids des défauts est trop fort.", "too many good clients refused: the weight on defaults is too strong.") : tr("trop de défauts passent : leur intrusion ne coûte pas assez cher.", "too many defaults slip through: their intrusion does not cost enough.")),
      };
    },
  },
];
