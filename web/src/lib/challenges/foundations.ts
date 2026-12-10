import { repaired, type Challenge } from "../challenge";
import {
  assignFolds, chronologicalSplit, crossValidate, decomposeAt, fitPolynomial, losses, makeSample, meanLoss, oneStandardError,
  randomSplit, repeatedFits, standardError, type FoldMode,
} from "../demos/foundations";
import type { Point } from "../demos/penalized";
import { num } from "../format";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// The broken models of the three Foundations fiches, each on the data its fiche opens with.

const average = (values: number[]) => values.reduce((s, v) => s + v, 0) / values.length;
const spread = (values: number[]) => {
  const mean = average(values);
  return Math.sqrt(average(values.map((v) => dmath.pow(v - mean, 2))));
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
    id: "leak", name: tr("Tester sur l’entraînement", "Testing on the training set"), view: "points", offers: ["leak"],
    goal: tr("Obtenez une note honnête : une erreur mesurée sur des points que le modèle n’a pas vus.", "Get an honest score: an error measured on points the model has not seen."),
    broken: { ...SPLIT_BASE, degree: 12, leak: true },
    story: () => {
      const leaked = splitRun({ ...SPLIT_BASE, degree: 12, leak: true });
      return tr(`Au degré 12, le « test » est fait des points d’entraînement : l’erreur affichée vaut ${num(leaked.testError)}. Elle mesure ce que le modèle a mémorisé.`,
        `At degree 12, the “test” is made of training points: the error shown is ${num(leaked.testError)}. It measures what the model has memorized.`);
    },
    judge: (k) => {
      const run = splitRun(k);
      return {
        measure: [tr("Erreur annoncée comme « test »", "Error reported as “test”"), num(run.testError)],
        figures: [[tr("Erreur entraînement", "Training error"), num(run.trainError)], [tr("Points mesurés", "Points measured"), String(run.test.length)]],
        repaired: !k.leak,
        status: repaired(!k.leak,
          tr(`mesurée sur ${run.test.length} points neufs, l’erreur vaut ${num(run.testError)}, contre ${num(run.trainError)} à l’entraînement.`, `measured on ${run.test.length} new points, the error is ${num(run.testError)}, against ${num(run.trainError)} in training.`),
          tr("le « test » est fait des points d’entraînement : cette note ne dit rien du neuf.", "the “test” is made of training points: this score says nothing about new data.")),
      };
    },
  },
  {
    id: "tiny", name: tr("Garder 2 points de test", "Keeping 2 test points"), view: "errors", offers: ["held"],
    goal: tr("Rendez la mesure stable : d’un découpage à l’autre, un écart type de l’erreur test sous 0,04.", "Make the measurement stable: from one split to the next, a standard deviation of the test error under 0.04."),
    broken: { ...SPLIT_BASE, degree: 3, held: 2 },
    story: () => {
      const errors = everySplit(3, 2);
      return tr(`Avec 2 points de test, sur ${SPLIT.splits} découpages, l’erreur va de ${num(Math.min(...errors))} à ${num(Math.max(...errors))}. Le modèle n’a presque pas changé : c’est la mesure qui est instable.`,
        `With 2 test points, over ${SPLIT.splits} splits, the error runs from ${num(Math.min(...errors))} to ${num(Math.max(...errors))}. The model has barely changed: it is the measurement that is unstable.`);
    },
    judge: (k) => {
      const errors = everySplit(k.degree, k.held);
      const sd = spread(errors);
      return {
        measure: [tr(`Écart type de l’erreur test, sur ${SPLIT.splits} découpages`, `Standard deviation of the test error, over ${SPLIT.splits} splits`), num(sd)],
        figures: [[tr("La plus basse", "The lowest"), num(Math.min(...errors))], [tr("La plus haute", "The highest"), num(Math.max(...errors))]],
        repaired: sd < STEADY,
        status: repaired(sd < STEADY,
          tr(`avec ${k.held} points de test, la note ne bouge plus autant d’un découpage à l’autre.`, `with ${k.held} test points, the score no longer moves as much from one split to the next.`),
          tr(`avec ${k.held} points de test, la note dépend encore trop du tirage.`, `with ${k.held} test points, the score still depends too much on the draw.`)),
      };
    },
  },
  {
    id: "complex", name: tr("Passer au degré 12", "Going to degree 12"), view: "points", offers: ["degree"],
    goal: tr(`Choisissez un degré qui tient sur n’importe quel découpage : une erreur test moyenne sous 0,1 sur ${SPLIT.splits} découpages.`, `Choose a degree that holds up on any split: a mean test error under 0.1 over ${SPLIT.splits} splits.`),
    broken: { ...SPLIT_BASE, degree: 12 },
    story: () => {
      const run = splitRun({ ...SPLIT_BASE, degree: 12 });
      return tr(`Au degré 12, l’erreur d’entraînement est minuscule (${num(run.trainError)}) et l’erreur test de ce découpage vaut ${num(run.testError)}.`,
        `At degree 12, the training error is tiny (${num(run.trainError)}) and the test error of this split is ${num(run.testError)}.`);
    },
    judge: (k) => {
      const mean = average(everySplit(k.degree, k.held));
      const run = splitRun(k);
      return {
        measure: [tr(`Erreur test moyenne, sur ${SPLIT.splits} découpages`, `Mean test error, over ${SPLIT.splits} splits`), num(mean)],
        figures: [[tr("Erreur entraînement", "Training error"), num(run.trainError)], [tr("Erreur test de ce découpage", "Test error of this split"), num(run.testError)]],
        repaired: mean < SOUND,
        status: repaired(mean < SOUND, tr(`au degré ${k.degree}, le modèle tient d’un découpage à l’autre.`, `at degree ${k.degree}, the model holds up from one split to the next.`),
          tr(`au degré ${k.degree}, certains découpages coûtent très cher.`, `at degree ${k.degree}, some splits cost a lot.`)),
      };
    },
  },
  {
    id: "time", name: tr("Découper au hasard une série", "Splitting a series at random"), view: "points", offers: ["mode"],
    goal: tr("Lisez x comme le temps : notez le modèle sur la période qui suit celle qu’il a apprise.", "Read x as time: score the model on the period that follows the one it learned."),
    broken: SPLIT_BASE,
    story: () => {
      const [random, later] = [splitRun(SPLIT_BASE), splitRun({ ...SPLIT_BASE, mode: "chrono" })];
      return tr(`Découpage au hasard : erreur test ${num(random.testError)}. Le modèle interpole entre des dates voisines. Sur la période qui suit, la même courbe donnerait ${num(later.testError)}.`,
        `Random split: test error ${num(random.testError)}. The model interpolates between neighboring dates. On the period that follows, the same curve would give ${num(later.testError)}.`);
    },
    judge: (k) => {
      const run = splitRun(k);
      const honest = k.mode === "chrono";
      return {
        measure: [tr("Erreur test", "Test error"), num(run.testError)],
        figures: [[tr("Erreur entraînement", "Training error"), num(run.trainError)], [tr("Points de test", "Test points"), String(run.test.length)]],
        repaired: honest,
        status: repaired(honest, tr(`le test vient après l’entraînement. L’erreur, ${num(run.testError)}, montre la vraie difficulté.`, `the test comes after the training. The error, ${num(run.testError)}, shows the real difficulty.`),
          tr("des points de test tombent entre deux points appris : le modèle connaît leur avenir.", "some test points fall between two learned points: the model knows their future.")),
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
  const shown = num(limit, 2);
  return {
    id, name, offers, broken,
    goal: tr(`Faites passer biais² + variance en x₀ = ${num(BIAS.x0, 2)} sous ${shown}.`, `Get bias² + variance at x₀ = ${num(BIAS.x0, 2)} under ${shown}.`),
    story: () => {
      const parts = at(broken);
      return tr(`${intro} En x₀, sur ${BIAS.draws} tirages : biais² ${num(parts.bias2, 4)}, variance ${num(parts.variance, 4)}.`, `${intro} At x₀, over ${BIAS.draws} draws: bias² ${num(parts.bias2, 4)}, variance ${num(parts.variance, 4)}.`);
    },
    judge: (k) => {
      const parts = at(k);
      const reducible = parts.bias2 + parts.variance;
      const met = reducible < limit;
      return {
        measure: [tr("Biais² + variance en x₀", "Bias² + variance at x₀"), num(reducible, 4)],
        figures: [[tr("Biais² en x₀", "Bias² at x₀"), num(parts.bias2, 4)], [tr("Variance en x₀", "Variance at x₀"), num(parts.variance, 4)]],
        repaired: met,
        status: repaired(met, tr(`ce qui peut être réduit est passé sous ${shown} ; il reste le bruit, ${num(parts.noise2, 4)}.`, `what can be reduced is now under ${shown}; what is left is the noise, ${num(parts.noise2, 4)}.`),
          parts.bias2 > parts.variance ? tr("le biais domine : le modèle rate la vraie relation à chaque tirage.", "bias dominates: the model misses the true relationship on every draw.")
            : tr("la variance domine : la courbe change trop d’un échantillon à l’autre.", "variance dominates: the curve changes too much from one sample to the next.")),
      };
    },
  };
}

export const BIAS_CHALLENGES: BiasChallenge[] = [
  biasChallenge("rigid", tr("Trop rigide", "Too rigid"), 0.02, { degree: 1, n: BIAS.n }, ["degree"], tr("Une droite pour une relation courbe.", "A straight line for a curved relationship.")),
  biasChallenge("flexible", tr("Trop souple", "Too flexible"), 0.02, { degree: 10, n: BIAS.n }, ["degree", "n"], tr("Degré 10 sur 15 points.", "Degree 10 on 15 points.")),
  biasChallenge("few", tr("Très peu de données", "Very little data"), 0.01, { degree: 3, n: 12 }, ["degree", "n"], tr("Douze points par échantillon.", "Twelve points per sample.")),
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
    id: "training", name: tr("Choisir avec l’erreur d’entraînement", "Choosing with the training error"), view: "degrees", offers: ["degree"],
    goal: tr("Appliquez la règle d’une erreur type : le degré le plus simple dont le score reste à moins d’une erreur type du meilleur.", "Apply the one-standard-error rule: the simplest degree whose score stays within one standard error of the best."),
    broken: { ...FOLD_BASE, degree: 10 },
    story: () => {
      const curve = foldCurve();
      const flattering = curve.reduce((a, b) => (b.training < a.training ? b : a));
      const best = curve[oneStandardError(curve).best - 1];
      return tr(`L’erreur d’entraînement désigne le degré ${flattering.degree} (${num(flattering.training)}). La validation croisée lui donne ${num(flattering.mean)}, contre ${num(best.mean)} au degré ${best.degree}.`,
        `The training error points to degree ${flattering.degree} (${num(flattering.training)}). Cross-validation gives it ${num(flattering.mean)}, against ${num(best.mean)} at degree ${best.degree}.`);
    },
    judge: (k) => {
      const curve = foldCurve();
      const choice = oneStandardError(curve);
      const here = curve[k.degree - 1];
      const best = curve[choice.best - 1];
      const limit = best.mean + (best.se || 0);
      const met = k.degree === choice.simplest;
      return {
        measure: [tr("Score de validation croisée", "Cross-validation score"), num(here.mean)],
        figures: [[tr("Seuil : meilleur + 1 erreur type", "Threshold: best + 1 standard error"), num(limit)], [tr("Erreur entraînement", "Training error"), num(here.training)]],
        repaired: met,
        status: repaired(met, tr(`le degré ${k.degree} est le plus simple sous le seuil.`, `degree ${k.degree} is the simplest under the threshold.`),
          here.mean > limit ? tr(`au degré ${k.degree}, le score dépasse le seuil.`, `at degree ${k.degree}, the score is over the threshold.`) : tr(`le degré ${k.degree} passe sous le seuil, mais un degré plus simple aussi.`, `degree ${k.degree} is under the threshold, but a simpler degree is too.`)),
      };
    },
  },
  {
    id: "two", name: tr("Seulement 2 blocs", "Only 2 folds"), view: "mixings", offers: ["k"],
    goal: tr(`Rendez le score stable : sur ${MIXINGS} mélanges différents, un écart type sous 0,012.`, `Make the score stable: over ${MIXINGS} different shuffles, a standard deviation under 0.012.`),
    broken: { ...FOLD_BASE, k: 2 },
    story: () => {
      const means = everyMixing(2, FOLDS.degree);
      return tr(`Avec 2 blocs, ${MIXINGS} mélanges donnent des scores allant de ${num(Math.min(...means))} à ${num(Math.max(...means))}. Chaque modèle n’apprend que sur la moitié des données.`,
        `With 2 folds, ${MIXINGS} shuffles give scores ranging from ${num(Math.min(...means))} to ${num(Math.max(...means))}. Each model learns on only half of the data.`);
    },
    judge: (k) => {
      const means = everyMixing(k.k, k.degree);
      const sd = spread(means);
      const met = sd < 0.012;
      return {
        measure: [tr(`Écart type du score, sur ${MIXINGS} mélanges`, `Standard deviation of the score, over ${MIXINGS} shuffles`), num(sd)],
        figures: [[tr("Score le plus bas", "Lowest score"), num(Math.min(...means))], [tr("Score le plus haut", "Highest score"), num(Math.max(...means))]],
        repaired: met,
        status: repaired(met, tr(`avec ${k.k} blocs, le mélange ne change presque plus la note.`, `with ${k.k} folds, the shuffle hardly changes the score any more.`), tr(`avec ${k.k} blocs, la note dépend encore trop du mélange.`, `with ${k.k} folds, the score still depends too much on the shuffle.`)),
      };
    },
  },
  {
    id: "time", name: tr("Mélanger une série", "Shuffling a series"), view: "folds", offers: ["mode", "degree"],
    goal: tr("Lisez x comme le temps : notez le modèle sans jamais apprendre sur le futur, puis ramenez le score sous 1.", "Read x as time: score the model without ever learning on the future, then bring the score under 1."),
    broken: FOLD_BASE,
    story: () => {
      const [mixed, grown] = [foldRun(FOLD_BASE), foldRun({ ...FOLD_BASE, mode: "expanding" })];
      return tr(`Blocs mélangés : score ${num(mixed.mean)}. Chaque point est entouré de voisins connus. En ne prédisant que la suite, le même modèle obtient ${num(grown.mean)}.`,
        `Shuffled folds: score ${num(mixed.mean)}. Every point is surrounded by known neighbors. Predicting only what comes next, the same model gets ${num(grown.mean)}.`);
    },
    judge: (k) => {
      const run = foldRun(k);
      const honest = k.mode === "expanding";
      const met = honest && run.mean < 1;
      return {
        measure: [tr("Score de validation croisée", "Cross-validation score"), num(run.mean)],
        figures: [[tr("Blocs notés", "Folds scored"), String(run.errors.length)], [tr("Erreur type", "Standard error"), num(run.se)]],
        repaired: met,
        status: repaired(met, tr(`le modèle n’apprend que sur le passé, et le degré ${k.degree} prolonge assez bien la série.`, `the model learns only on the past, and degree ${k.degree} extends the series well enough.`),
          honest ? tr(`la note ne voit plus le futur, mais le degré ${k.degree} extrapole mal.`, `the score no longer sees the future, but degree ${k.degree} extrapolates badly.`) : tr("ces blocs apprennent encore sur des points qui viennent après ceux qu’ils notent.", "these folds still learn on points that come after the ones they score.")),
      };
    },
  },
];
