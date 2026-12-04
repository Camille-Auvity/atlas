import { repaired, type Challenge } from "../challenge";
import { badness, balanced, calibration, fitGaussian, fitWords, gaussianError, gaussianProbability, headlines, ratios, wordError, type Bin, type Verdict, type WordModel } from "../demos/bayes";
import { fr } from "../format";

// The broken classifiers of the fiche: simulated headlines and clients.

export const TRAINING = headlines(10, 60);
export const FRESH = headlines(900, 2000);
/** "recul, perte, dette, record": the last word never appeared in the bad news of the training set. */
export const HEADLINE = [6, 7, 8, 0];
const SURE = 0.7; // probability of bad news the headline must get back
export const COLUMNS = 12;
const REPEATED = { train: ratios(3, 4000, COLUMNS, 0.3), test: ratios(4, 4000, COLUMNS, 0.3) };
const GAP = 0.03; // distance between announced and observed that counts as keeping one's word
export const RARE_RATE = 0.05;
const RARE = { train: balanced(ratios(5, 8000, 1, RARE_RATE)), test: ratios(6, 8000, 1, RARE_RATE) };
const CLOSE = 0.01; // between the mean probability announced and the share of defaults
const percent = (v: number, digits = 1) => (Number.isNaN(v) ? "–" : `${fr(v * 100, digits)} %`);

export type BayesKnobs = { alpha: number; columns: number; prior: number };
export type BayesId = "unseen" | "copies" | "prior";
export type BayesChallenge = Challenge<BayesKnobs> & { id: BayesId; offers: (keyof BayesKnobs)[] };
const BASE: BayesKnobs = { alpha: 0, columns: COLUMNS, prior: 0.5 };

export type WordsRun = { kind: "words"; model: WordModel; verdict: Verdict; error: number };
export type ReliabilityRun = {
  kind: "reliability"; bins: Bin[]; gap: number; error: number;
  /** The mean probability announced, and the share of defaults observed. */
  mean: number; share: number;
  /** Clients announced as more likely to default than not, and those among them who do. */
  flagged: number; caught: number;
  /** The share of clients announced above 99 % or below 1 %. */
  sure: number;
};

const runs = new Map<string, WordsRun | ReliabilityRun>();

function announced(train: typeof REPEATED.train, test: typeof REPEATED.train, prior?: number): ReliabilityRun {
  const model = fitGaussian(train, prior);
  const predictions = test.map((r) => ({ p: gaussianProbability(model, r.x), y: r.y }));
  const flagged = predictions.filter((q) => q.p > 0.5);
  return {
    kind: "reliability", ...calibration(predictions), error: gaussianError(model, test),
    mean: predictions.reduce((t, q) => t + q.p, 0) / predictions.length,
    share: predictions.filter((q) => q.y === 1).length / predictions.length,
    flagged: flagged.length, caught: flagged.filter((q) => q.y === 1).length,
    sure: predictions.filter((q) => q.p > 0.99 || q.p < 0.01).length / predictions.length,
  };
}

function build(id: BayesId, k: BayesKnobs): WordsRun | ReliabilityRun {
  if (id === "unseen") {
    const model = fitWords(TRAINING, k.alpha);
    return { kind: "words", model, verdict: badness(model, HEADLINE), error: wordError(model, FRESH) };
  }
  if (id === "prior") return announced(RARE.train, RARE.test, k.prior);
  const cut = (rows: typeof REPEATED.train) => rows.map((r) => ({ y: r.y, x: r.x.slice(0, k.columns) }));
  return announced(cut(REPEATED.train), cut(REPEATED.test));
}

/** What a challenge draws and judges; each setting is computed once. */
export function bayesRun(id: BayesId, k: BayesKnobs): WordsRun | ReliabilityRun {
  const key = `${id} ${id === "unseen" ? k.alpha : id === "copies" ? k.columns : k.prior}`;
  let run = runs.get(key);
  if (!run) runs.set(key, (run = build(id, k)));
  return run;
}

const words = (k: BayesKnobs) => bayesRun("unseen", k) as WordsRun;
const reliability = (id: BayesId, k: BayesKnobs) => bayesRun(id, k) as ReliabilityRun;
/** Announced probabilities when the clients are described by the first of their ratios. */
export const repeated = (columns: number): ReliabilityRun => reliability("copies", { ...BASE, columns });

export const BAYES_CHALLENGES: BayesChallenge[] = [
  {
    id: "unseen", name: "Un mot jamais vu", offers: ["alpha"], broken: BASE,
    goal: `Faites juger ce titre « mauvaise nouvelle » avec une probabilité d’au moins ${percent(SURE, 0)}.`,
    story: () => `Arrive le titre « recul, perte, dette, record ». Aucune mauvaise nouvelle d’entraînement ne contenait « record » : le modèle annonce ${percent(words(BASE).verdict.p, 0)} de chances qu’elle soit mauvaise.`,
    judge: (k) => {
      const run = words(k);
      const met = run.verdict.p >= SURE;
      return {
        measure: ["Probabilité de mauvaise nouvelle", percent(run.verdict.p, 0)],
        figures: [["Comptage ajouté (α)", fr(k.alpha, 1)], ["Titres de test mal classés", percent(run.error)]],
        repaired: met,
        status: repaired(met, "le mot jamais vu pèse encore contre, mais ne décide plus seul.",
          k.alpha === 0 ? "un seul comptage nul annule tous les autres mots." : "tant de comptages ajoutés effacent ce que les titres ont appris."),
      };
    },
  },
  {
    id: "copies", name: "Douze fois le même indice", offers: ["columns"], broken: BASE,
    goal: `Ramenez l’écart entre probabilités annoncées et fréquences observées à ${fr(GAP * 100, 0)} points au plus.`,
    story: () => {
      const run = reliability("copies", BASE);
      return `${COLUMNS} ratios mesurent tous la même fragilité. Bayes naïf les croit indépendants et compte l’indice ${COLUMNS} fois : l’écart entre ce qu’il annonce et ce qui arrive atteint ${fr(run.gap * 100, 1)} points.`;
    },
    judge: (k) => {
      const run = reliability("copies", k);
      const met = run.gap <= GAP;
      return {
        measure: ["Écart annoncé / observé", `${fr(run.gap * 100, 1)} points`],
        figures: [["Ratios gardés", String(k.columns)], ["Nouveaux clients mal classés", percent(run.error)]],
        repaired: met,
        status: repaired(met, "un indice compté une fois : les probabilités tiennent parole.", "le même indice est encore compté plusieurs fois."),
      };
    },
  },
  {
    id: "prior", name: "Des classes rééquilibrées", offers: ["prior"], broken: BASE,
    goal: "Ramenez la probabilité moyenne annoncée à moins d’un point de la part réelle de défauts.",
    story: () => {
      const run = reliability("prior", BASE);
      return `Le modèle a été entraîné sur autant de défauts que de bons clients, alors que ${percent(run.share)} des clients font défaut. Il annonce en moyenne ${percent(run.mean)} de risque, et refuse ${run.flagged} clients sur ${RARE.test.length}.`;
    },
    judge: (k) => {
      const run = reliability("prior", k);
      const met = Math.abs(run.mean - run.share) < CLOSE;
      return {
        measure: ["Risque moyen annoncé", percent(run.mean)],
        figures: [["Part réelle de défauts", percent(run.share)], ["Clients jugés « défaut »", String(run.flagged)], ["dont vrais défauts", String(run.caught)]],
        repaired: met,
        status: repaired(met, "l’a priori correspond à la population : le risque annoncé redevient crédible.",
          run.mean > run.share ? "le modèle voit des défauts partout : son a priori est trop haut." : "a priori trop bas : le modèle sous-estime le risque."),
      };
    },
  },
];
