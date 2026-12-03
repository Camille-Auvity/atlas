import { repaired, type Challenge } from "../challenge";
import {
  assignFolds, chronologicalSplit, crossValidate, decomposeAt, fitPolynomial, losses, makeSample, meanLoss, oneStandardError,
  randomSplit, repeatedFits, standardError, type FoldMode,
} from "../demos/foundations";
import type { Point } from "../demos/penalized";
import { fr } from "../format";

// The broken models of the three Foundations fiches, each on the data its fiche opens with.

const average = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
const spread = (values: number[]) => {
  const mean = average(values);
  return Math.sqrt(average(values.map((v) => (v - mean) ** 2)));
};

/* --- Train / test --- */

export const SPLIT = { seed: 6, n: 40, noise: 0.27, splits: 50, degree: 5, held: 12 };
export type SplitMode = "random" | "chrono";
const POINTS = makeSample(SPLIT.seed, SPLIT.n, SPLIT.noise);

/** Fits on the training side of a split and measures both sides; with `leak` the « test » is the training set. */
export function evaluate(points: Point[], held: boolean[], degree: number, leak = false) {
  const train = points.filter((_, i) => !held[i]);
  const test = leak ? train : points.filter((_, i) => held[i]);
  const f = fitPolynomial(train, degree);
  const testLosses = losses(f, test);
  const trainError = meanLoss(f, train);
  const testError = meanLoss(f, test);
  return { f, train, test, trainError, testError, gap: testError - trainError, se: standardError(testLosses) };
}

export type SplitKnobs = { degree: number; held: number; leak: boolean; mode: SplitMode };
export const splitMask = (k: SplitKnobs) => (k.mode === "chrono" ? chronologicalSplit(POINTS, k.held) : randomSplit(SPLIT.n, k.held, 1));
export const splitRun = (k: SplitKnobs) => ({ points: POINTS, mask: splitMask(k), ...evaluate(POINTS, splitMask(k), k.degree, k.leak) });
export const everySplit = (degree: number, held: number) =>
  Array.from({ length: SPLIT.splits }, (_, i) => evaluate(POINTS, randomSplit(SPLIT.n, held, i + 1), degree).testError);

const SPLIT_BASE: SplitKnobs = { degree: SPLIT.degree, held: SPLIT.held, leak: false, mode: "random" };
const STEADY = 0.04;
const SOUND = 0.1;

export type SplitChallenge = Challenge<SplitKnobs> & { view: "points" | "errors"; offers: (keyof SplitKnobs)[] };

export const SPLIT_CHALLENGES: SplitChallenge[] = [
  {
    id: "leak", name: "Tester sur l’entraînement", view: "points", offers: ["leak"],
    goal: "Obtenez une note honnête : une erreur mesurée sur des points que le modèle n’a pas vus.",
    broken: { ...SPLIT_BASE, degree: 12, leak: true },
    story: () => {
      const leaked = splitRun({ ...SPLIT_BASE, degree: 12, leak: true });
      return `Au degré 12, le « test » est fait des points d’entraînement : l’erreur affichée vaut ${fr(leaked.testError)}. Elle mesure ce que le modèle a mémorisé.`;
    },
    judge: (k) => {
      const run = splitRun(k);
      return {
        measure: ["Erreur annoncée comme « test »", fr(run.testError)],
        figures: [["Erreur entraînement", fr(run.trainError)], ["Points mesurés", String(run.test.length)]],
        repaired: !k.leak,
        status: repaired(!k.leak,
          `mesurée sur ${run.test.length} points neufs, l’erreur vaut ${fr(run.testError)}, contre ${fr(run.trainError)} à l’entraînement.`,
          "le « test » est fait des points d’entraînement : cette note ne dit rien du neuf."),
      };
    },
  },
  {
    id: "tiny", name: "Garder 2 points de test", view: "errors", offers: ["held"],
    goal: "Rendez la mesure stable : d’un découpage à l’autre, un écart type de l’erreur test sous 0,04.",
    broken: { ...SPLIT_BASE, degree: 3, held: 2 },
    story: () => {
      const errors = everySplit(3, 2);
      return `Avec 2 points de test, sur ${SPLIT.splits} découpages, l’erreur va de ${fr(Math.min(...errors))} à ${fr(Math.max(...errors))}. Le modèle n’a presque pas changé : c’est la mesure qui est instable.`;
    },
    judge: (k) => {
      const errors = everySplit(k.degree, k.held);
      const sd = spread(errors);
      return {
        measure: [`Écart type de l’erreur test, sur ${SPLIT.splits} découpages`, fr(sd)],
        figures: [["La plus basse", fr(Math.min(...errors))], ["La plus haute", fr(Math.max(...errors))]],
        repaired: sd < STEADY,
        status: repaired(sd < STEADY,
          `avec ${k.held} points de test, la note ne bouge plus autant d’un découpage à l’autre.`,
          `avec ${k.held} points de test, la note dépend encore trop du tirage.`),
      };
    },
  },
  {
    id: "complex", name: "Passer au degré 12", view: "points", offers: ["degree"],
    goal: `Choisissez un degré qui tient sur n’importe quel découpage : une erreur test moyenne sous 0,1 sur ${SPLIT.splits} découpages.`,
    broken: { ...SPLIT_BASE, degree: 12 },
    story: () => {
      const run = splitRun({ ...SPLIT_BASE, degree: 12 });
      return `Au degré 12, l’erreur d’entraînement est minuscule (${fr(run.trainError)}) et l’erreur test de ce découpage vaut ${fr(run.testError)}.`;
    },
    judge: (k) => {
      const mean = average(everySplit(k.degree, k.held));
      const run = splitRun(k);
      return {
        measure: [`Erreur test moyenne, sur ${SPLIT.splits} découpages`, fr(mean)],
        figures: [["Erreur entraînement", fr(run.trainError)], ["Erreur test de ce découpage", fr(run.testError)]],
        repaired: mean < SOUND,
        status: repaired(mean < SOUND, `au degré ${k.degree}, le modèle tient d’un découpage à l’autre.`,
          `au degré ${k.degree}, certains découpages coûtent très cher.`),
      };
    },
  },
  {
    id: "time", name: "Découper au hasard une série", view: "points", offers: ["mode"],
    goal: "Lisez x comme le temps : notez le modèle sur la période qui suit celle qu’il a apprise.",
    broken: SPLIT_BASE,
    story: () => {
      const [random, later] = [splitRun(SPLIT_BASE), splitRun({ ...SPLIT_BASE, mode: "chrono" })];
      return `Découpage au hasard : erreur test ${fr(random.testError)}. Le modèle interpole entre des dates voisines. Sur la période qui suit, la même courbe donnerait ${fr(later.testError)}.`;
    },
    judge: (k) => {
      const run = splitRun(k);
      const honest = k.mode === "chrono";
      return {
        measure: ["Erreur test", fr(run.testError)],
        figures: [["Erreur entraînement", fr(run.trainError)], ["Points de test", String(run.test.length)]],
        repaired: honest,
        status: repaired(honest, `le test vient après l’entraînement. L’erreur, ${fr(run.testError)}, montre la vraie difficulté.`,
          "des points de test tombent entre deux points appris : le modèle connaît leur avenir."),
      };
    },
  },
];

/* --- Bias and variance --- */

export const BIAS = { draws: 60, shown: 8, degree: 3, n: 15, noise: 0.27, x0: 0.55 };
export type BiasKnobs = { degree: number; n: number };
export const biasFits = (k: BiasKnobs) => repeatedFits(BIAS.draws, k.n, BIAS.noise, k.degree);

export type BiasChallenge = Challenge<BiasKnobs> & { offers: (keyof BiasKnobs)[] };

function biasChallenge(id: string, name: string, limit: number, broken: BiasKnobs, offers: (keyof BiasKnobs)[], intro: string): BiasChallenge {
  const at = (k: BiasKnobs) => decomposeAt(biasFits(k), BIAS.x0, BIAS.noise);
  const shown = fr(limit, 2);
  return {
    id, name, offers, broken,
    goal: `Faites passer biais² + variance en x₀ = ${fr(BIAS.x0, 2)} sous ${shown}.`,
    story: () => {
      const parts = at(broken);
      return `${intro} En x₀, sur ${BIAS.draws} tirages : biais² ${fr(parts.bias2, 4)}, variance ${fr(parts.variance, 4)}.`;
    },
    judge: (k) => {
      const parts = at(k);
      const reducible = parts.bias2 + parts.variance;
      const met = reducible < limit;
      return {
        measure: ["Biais² + variance en x₀", fr(reducible, 4)],
        figures: [["Biais² en x₀", fr(parts.bias2, 4)], ["Variance en x₀", fr(parts.variance, 4)]],
        repaired: met,
        status: repaired(met, `ce qui peut être réduit est passé sous ${shown} ; il reste le bruit, ${fr(parts.noise2, 4)}.`,
          parts.bias2 > parts.variance ? "le biais domine : le modèle rate la vraie relation à chaque tirage."
            : "la variance domine : la courbe change trop d’un échantillon à l’autre."),
      };
    },
  };
}

export const BIAS_CHALLENGES: BiasChallenge[] = [
  biasChallenge("rigid", "Trop rigide", 0.02, { degree: 1, n: BIAS.n }, ["degree"], "Une droite pour une relation courbe."),
  biasChallenge("flexible", "Trop souple", 0.02, { degree: 10, n: BIAS.n }, ["degree", "n"], "Degré 10 sur 15 points."),
  biasChallenge("few", "Très peu de données", 0.01, { degree: 3, n: 12 }, ["degree", "n"], "Douze points par échantillon."),
];

/* --- Cross-validation --- */

export const FOLDS = { seed: 4, n: 30, noise: 0.27, k: 5, degree: 3 };
export const DEGREES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export type FoldChoice = FoldMode | "expanding";
const SERIES = makeSample(FOLDS.seed, FOLDS.n, FOLDS.noise);

export const score = (points: Point[], k: number, degree: number, mode: FoldChoice, mixing: number) =>
  crossValidate(points, assignFolds(points, k, mode === "shuffled" ? "shuffled" : "blocked", mixing), k, degree, mode === "expanding");

export const curveByDegree = (points: Point[], k: number, mode: FoldChoice, mixing: number) =>
  DEGREES.map((degree) => {
    const r = score(points, k, degree, mode, mixing);
    return { degree, mean: r.mean, se: r.se, training: meanLoss(fitPolynomial(points, degree), points) };
  });

export type FoldKnobs = { k: number; degree: number; mode: FoldChoice };
export const MIXINGS = 20;
export const everyMixing = (k: number, degree: number) => Array.from({ length: MIXINGS }, (_, i) => score(SERIES, k, degree, "shuffled", i + 1).mean);
export const foldCurve = () => curveByDegree(SERIES, FOLDS.k, "shuffled", 1);
export const foldRun = (k: FoldKnobs) => ({ points: SERIES, ...score(SERIES, k.k, k.degree, k.mode, 1) });

const FOLD_BASE: FoldKnobs = { k: FOLDS.k, degree: FOLDS.degree, mode: "shuffled" };

export type FoldChallenge = Challenge<FoldKnobs> & { view: "degrees" | "mixings" | "folds"; offers: (keyof FoldKnobs)[] };

export const FOLD_CHALLENGES: FoldChallenge[] = [
  {
    id: "training", name: "Choisir avec l’erreur d’entraînement", view: "degrees", offers: ["degree"],
    goal: "Appliquez la règle d’une erreur type : le degré le plus simple dont le score reste à moins d’une erreur type du meilleur.",
    broken: { ...FOLD_BASE, degree: 10 },
    story: () => {
      const curve = foldCurve();
      const flattering = curve.reduce((a, b) => (b.training < a.training ? b : a));
      const best = curve[oneStandardError(curve).best - 1];
      return `L’erreur d’entraînement désigne le degré ${flattering.degree} (${fr(flattering.training)}). La validation croisée lui donne ${fr(flattering.mean)}, contre ${fr(best.mean)} au degré ${best.degree}.`;
    },
    judge: (k) => {
      const curve = foldCurve();
      const choice = oneStandardError(curve);
      const here = curve[k.degree - 1];
      const best = curve[choice.best - 1];
      const limit = best.mean + (best.se || 0);
      const met = k.degree === choice.simplest;
      return {
        measure: ["Score de validation croisée", fr(here.mean)],
        figures: [["Seuil : meilleur + 1 erreur type", fr(limit)], ["Erreur entraînement", fr(here.training)]],
        repaired: met,
        status: repaired(met, `le degré ${k.degree} est le plus simple sous le seuil.`,
          here.mean > limit ? `au degré ${k.degree}, le score dépasse le seuil.` : `le degré ${k.degree} passe sous le seuil, mais un degré plus simple aussi.`),
      };
    },
  },
  {
    id: "two", name: "Seulement 2 blocs", view: "mixings", offers: ["k"],
    goal: `Rendez le score stable : sur ${MIXINGS} mélanges différents, un écart type sous 0,012.`,
    broken: { ...FOLD_BASE, k: 2 },
    story: () => {
      const means = everyMixing(2, FOLDS.degree);
      return `Avec 2 blocs, ${MIXINGS} mélanges donnent des scores allant de ${fr(Math.min(...means))} à ${fr(Math.max(...means))}. Chaque modèle n’apprend que sur la moitié des données.`;
    },
    judge: (k) => {
      const means = everyMixing(k.k, k.degree);
      const sd = spread(means);
      const met = sd < 0.012;
      return {
        measure: [`Écart type du score, sur ${MIXINGS} mélanges`, fr(sd)],
        figures: [["Score le plus bas", fr(Math.min(...means))], ["Score le plus haut", fr(Math.max(...means))]],
        repaired: met,
        status: repaired(met, `avec ${k.k} blocs, le mélange ne change presque plus la note.`, `avec ${k.k} blocs, la note dépend encore trop du mélange.`),
      };
    },
  },
  {
    id: "time", name: "Mélanger une série", view: "folds", offers: ["mode", "degree"],
    goal: "Lisez x comme le temps : notez le modèle sans jamais apprendre sur le futur, puis ramenez le score sous 1.",
    broken: FOLD_BASE,
    story: () => {
      const [mixed, grown] = [foldRun(FOLD_BASE), foldRun({ ...FOLD_BASE, mode: "expanding" })];
      return `Blocs mélangés : score ${fr(mixed.mean)}. Chaque point est entouré de voisins connus. En ne prédisant que la suite, le même modèle obtient ${fr(grown.mean)}.`;
    },
    judge: (k) => {
      const run = foldRun(k);
      const honest = k.mode === "expanding";
      const met = honest && run.mean < 1;
      return {
        measure: ["Score de validation croisée", fr(run.mean)],
        figures: [["Blocs notés", String(run.errors.length)], ["Erreur type", fr(run.se)]],
        repaired: met,
        status: repaired(met, `le modèle n’apprend que sur le passé, et le degré ${k.degree} prolonge assez bien la série.`,
          honest ? `la note ne voit plus le futur, mais le degré ${k.degree} extrapole mal.` : "ces blocs apprennent encore sur des points qui viennent après ceux qu’ils notent."),
      };
    },
  },
];
