import { repaired, type Challenge } from "../challenge";
import type { Row } from "../demos/cart";
import { standardiser } from "../demos/knn";
import { clouds, decision, fitSvm, marginWidth, svmError, type Kernel, type Svm } from "../demos/svm";
import { fr } from "../format";
import { BORROWERS } from "./knn";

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

const percent = (v: number, digits = 1) => `${fr(v * 100, digits)} %`;
/** A setting taken from a list of round values, as one writes it. */
export const round = (v: number): string => v.toLocaleString("fr-FR");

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
    id: "mislabel", name: "Un client mal étiqueté", offers: ["C"], broken: BASE,
    goal: `Un seul client porte la mauvaise étiquette. Ramenez la part de nouveaux clients mal classés à ${percent(MISLABEL_ERROR, 0)} au plus.`,
    story: () => {
      const run = svmRun("mislabel", BASE);
      return `Avec C = ${round(BASE.C)}, aucune intrusion n’est tolérée : la bande vide se réduit à ${fr(marginWidth(run.model), 3)} pour contourner un seul client, et ${percent(run.test)} des nouveaux sont mal classés.`;
    },
    judge: (k) => {
      const run = svmRun("mislabel", k);
      const met = run.test <= MISLABEL_ERROR;
      return {
        measure: ["Nouveaux clients mal classés", percent(run.test)],
        figures: [["Largeur de la marge", fr(marginWidth(run.model), 3)], ["Prix d’une intrusion (C)", round(k.C)]],
        repaired: met,
        status: repaired(met, "la bande redevient large : une seule exception ne la dicte plus.",
          k.C < 1 ? "prix trop bas : la frontière ne tient plus compte des clients." : "prix trop élevé : la frontière se tord pour une seule étiquette fausse."),
      };
    },
  },
  {
    id: "gamma", name: "Une île par client", offers: ["gamma"], broken: BASE,
    goal: `Ramenez la part de nouveaux clients mal classés à ${percent(GAMMA_ERROR, 0)} au plus.`,
    story: () => {
      const run = svmRun("gamma", BASE);
      return `Avec γ = ${round(BASE.gamma)}, le noyau gaussien ne voit pas plus loin que le bout de son nez : ${percent(run.train)} d’erreur sur l’entraînement, ${percent(run.test)} sur les nouveaux clients.`;
    },
    judge: (k) => {
      const run = svmRun("gamma", k);
      const met = run.test <= GAMMA_ERROR;
      return {
        measure: ["Nouveaux clients mal classés", percent(run.test)],
        figures: [["Sur l’entraînement", percent(run.train)], ["Vecteurs de support", `${run.model.support.length} sur ${run.rows.length}`]],
        repaired: met,
        status: repaired(met, "chaque client pèse sur son voisinage, et la frontière retrouve la forme du disque.",
          k.gamma < 0.1 ? "noyau trop large : la frontière ne sait plus se courber." : "noyau trop étroit : chaque client garde son île."),
      };
    },
  },
  {
    id: "rare", name: "Les défauts ignorés", offers: ["weight"], broken: BASE,
    goal: `Détectez au moins ${percent(CAUGHT, 0)} des défauts sans refuser plus de ${percent(REFUSED, 0)} des bons clients.`,
    story: () => {
      const run = svmRun("rare", BASE);
      return `Les défauts sont rares. La machine ne se trompe que sur ${percent(run.test)} des nouveaux clients, parce qu’elle ne refuse personne.`;
    },
    judge: (k) => {
      const run = svmRun("rare", k);
      const met = run.caught >= CAUGHT && run.refused <= REFUSED;
      return {
        measure: ["Défauts détectés", percent(run.caught, 0)],
        figures: [["Bons clients refusés", percent(run.refused)], ["Prix d’une intrusion d’un défaut", `× ${k.weight}`]],
        repaired: met,
        status: repaired(met, "un défaut qui passe coûte assez cher pour que la frontière se déplace.",
          run.refused > REFUSED ? "trop de bons clients refusés : le poids des défauts est trop fort." : "trop de défauts passent : leur intrusion ne coûte pas assez cher."),
      };
    },
  },
];
