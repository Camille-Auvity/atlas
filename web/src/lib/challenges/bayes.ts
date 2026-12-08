import { repaired, type Challenge } from "../challenge";
import { badness, balanced, calibration, fitGaussian, fitWords, gaussianError, gaussianProbability, headlines, ratios, VOCABULARY, wordError, type Bin, type Verdict, type WordModel } from "../demos/bayes";
import { num, percentOf } from "../format";
import { tr } from "../i18n";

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
export const RARE = { train: balanced(ratios(5, 8000, 1, RARE_RATE)), test: ratios(6, 8000, 1, RARE_RATE) };
const CLOSE = 0.01; // between the mean probability announced and the share of defaults
const percent = (v: number, digits = 1) => (Number.isNaN(v) ? "–" : percentOf(v, digits));

/** The words of the headlines, in the order of the vocabulary, as the reader sees them. */
const ENGLISH_WORDS = ["record", "contract", "dividend", "rise", "quarter", "group", "decline", "loss", "debt", "warning", "inquiry", "strike"];
export const wordName = (w: number): string => tr(VOCABULARY[w], ENGLISH_WORDS[w]);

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
    id: "unseen", name: tr("Un mot jamais vu", "A word never seen"), offers: ["alpha"], broken: BASE,
    goal: tr(`Faites juger ce titre « mauvaise nouvelle » avec une probabilité d’au moins ${percent(SURE, 0)}.`, `Get this headline judged “bad news” with a probability of at least ${percent(SURE, 0)}.`),
    story: () => tr(
      `Arrive le titre « recul, perte, dette, record ». Aucune mauvaise nouvelle d’entraînement ne contenait « record » : le modèle annonce ${percent(words(BASE).verdict.p, 0)} de chances qu’elle soit mauvaise.`,
      `The headline “decline, loss, debt, record” comes in. None of the bad news in the training set contained “record”: the model gives it a ${percent(words(BASE).verdict.p, 0)} chance of being bad.`,
    ),
    judge: (k) => {
      const run = words(k);
      const met = run.verdict.p >= SURE;
      return {
        measure: [tr("Probabilité de mauvaise nouvelle", "Probability of bad news"), percent(run.verdict.p, 0)],
        figures: [[tr("Comptage ajouté (α)", "Count added (α)"), num(k.alpha, 1)], [tr("Titres de test mal classés", "Test headlines misclassified"), percent(run.error)]],
        repaired: met,
        status: repaired(met, tr("le mot jamais vu pèse encore contre, mais ne décide plus seul.", "the word never seen still counts against it, but no longer decides alone."),
          k.alpha === 0 ? tr("un seul comptage nul annule tous les autres mots.", "a single zero count cancels all the other words.") : tr("tant de comptages ajoutés effacent ce que les titres ont appris.", "so many added counts wipe out what the headlines taught.")),
      };
    },
  },
  {
    id: "copies", name: tr("Douze fois le même indice", "The same clue twelve times"), offers: ["columns"], broken: BASE,
    goal: tr(`Ramenez l’écart entre probabilités annoncées et fréquences observées à ${num(GAP * 100, 0)} points au plus.`, `Bring the gap between announced probabilities and observed frequencies down to ${num(GAP * 100, 0)} points at most.`),
    story: () => {
      const run = reliability("copies", BASE);
      return tr(
        `${COLUMNS} ratios mesurent tous la même fragilité. Bayes naïf les croit indépendants et compte l’indice ${COLUMNS} fois : l’écart entre ce qu’il annonce et ce qui arrive atteint ${num(run.gap * 100, 1)} points.`,
        `${COLUMNS} ratios all measure the same weakness. Naive Bayes believes them independent and counts the clue ${COLUMNS} times: the gap between what it announces and what happens reaches ${num(run.gap * 100, 1)} points.`,
      );
    },
    judge: (k) => {
      const run = reliability("copies", k);
      const met = run.gap <= GAP;
      return {
        measure: [tr("Écart annoncé / observé", "Gap announced / observed"), `${num(run.gap * 100, 1)} points`],
        figures: [[tr("Ratios gardés", "Ratios kept"), String(k.columns)], [tr("Nouveaux clients mal classés", "New clients misclassified"), percent(run.error)]],
        repaired: met,
        status: repaired(met, tr("un indice compté une fois : les probabilités tiennent parole.", "a clue counted once: the probabilities keep their word."), tr("le même indice est encore compté plusieurs fois.", "the same clue is still counted several times.")),
      };
    },
  },
  {
    id: "prior", name: tr("Des classes rééquilibrées", "Rebalanced classes"), offers: ["prior"], broken: BASE,
    goal: tr("Ramenez la probabilité moyenne annoncée à moins d’un point de la part réelle de défauts.", "Bring the mean announced probability within one point of the real share of defaults."),
    story: () => {
      const run = reliability("prior", BASE);
      return tr(
        `Le modèle a été entraîné sur autant de défauts que de bons clients, alors que ${percent(run.share)} des clients font défaut. Il annonce en moyenne ${percent(run.mean)} de risque, et refuse ${run.flagged} clients sur ${RARE.test.length}.`,
        `The model was trained on as many defaults as good clients, while ${percent(run.share)} of clients default. It announces a ${percent(run.mean)} risk on average, and refuses ${run.flagged} clients out of ${RARE.test.length}.`,
      );
    },
    judge: (k) => {
      const run = reliability("prior", k);
      const met = Math.abs(run.mean - run.share) < CLOSE;
      return {
        measure: [tr("Risque moyen annoncé", "Mean risk announced"), percent(run.mean)],
        figures: [[tr("Part réelle de défauts", "Real share of defaults"), percent(run.share)], [tr("Clients jugés « défaut »", "Clients judged “default”"), String(run.flagged)], [tr("dont vrais défauts", "of which real defaults"), String(run.caught)]],
        repaired: met,
        status: repaired(met, tr("l’a priori correspond à la population : le risque annoncé redevient crédible.", "the prior matches the population: the announced risk is credible again."),
          run.mean > run.share ? tr("le modèle voit des défauts partout : son a priori est trop haut.", "the model sees defaults everywhere: its prior is too high.") : tr("a priori trop bas : le modèle sous-estime le risque.", "prior too low: the model underestimates the risk.")),
      };
    },
  },
];
