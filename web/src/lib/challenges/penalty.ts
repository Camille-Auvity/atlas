import { repaired, type Challenge } from "../challenge";
import { design, fit, makeCurveData, meanSquaredError, POWERS, type Design, type Method, type Point } from "../demos/penalized";
import { num } from "../format";
import { tr } from "../i18n";
import { dmath } from "../dmath";

// The broken models of the three penalization fiches (Ridge, LASSO, Elastic Net), each on the data its fiche opens with.

export type PenaltyKind = "ridge" | "lasso" | "elastic";
export type PenaltyKnobs = { t: number; drop: boolean };
export type PenaltyId = "none" | "max" | "outlier" | "selection";
export type PenaltyChallenge = Challenge<PenaltyKnobs> & { id: PenaltyId; offers: (keyof PenaltyKnobs)[] };

export const OUTLIER: Point = { x: 0.12, y: -1.75 };
export const DEFAULT_ALPHA = 0.5;
const TOLERANCE = 1.15;
const SAMPLE = { seed: 4, other: 5 };

export const methodOf = (kind: PenaltyKind, alpha = DEFAULT_ALPHA): Method =>
  kind === "ridge" ? { kind: "ridge" } : { kind: "elastic", alpha: kind === "lasso" ? 1 : alpha };

/** λ runs from 10^min (t = 0) to 10^max (t = 100). */
export const lambdaAt = (exponents: [number, number], t: number) => dmath.pow(10, exponents[0] + ((exponents[1] - exponents[0]) * t) / 100);

export const DATA = makeCurveData(SAMPLE.seed);
export const OTHER = makeCurveData(SAMPLE.other);

export type Run = { model: Design; weights: number[]; train: number; test: number; max: number; zeros: number };
export const runOn = (data: { train: Point[]; test: Point[] }, method: Method, lambda: number): Run => {
  const model = design(data.train, POWERS);
  const weights = fit(model, lambda, method);
  return {
    model, weights, train: meanSquaredError(model, weights, data.train), test: meanSquaredError(model, weights, data.test),
    max: Math.max(...weights.map(Math.abs)), zeros: weights.filter((v) => v === 0).length,
  };
};

/** The data a challenge works on: the fiche's sample, with the outlier when it is asked for. */
export const dataOf = (id: PenaltyId, k: PenaltyKnobs) =>
  id === "outlier" && !k.drop ? { ...DATA, train: [...DATA.train, OUTLIER] } : DATA;

export const penaltyRun = (id: PenaltyId, kind: PenaltyKind, exponents: [number, number], k: PenaltyKnobs) =>
  runOn(dataOf(id, k), methodOf(kind), lambdaAt(exponents, k.t));
/** The second sample of the selection challenge. */
export const otherRun = (kind: PenaltyKind, exponents: [number, number], k: PenaltyKnobs) =>
  runOn(OTHER, methodOf(kind), lambdaAt(exponents, k.t));

const bests = new Map<string, { test: number; at: number }>();
/** The lowest test error over every λ of the slider, and where it is. */
export function best(kind: PenaltyKind, exponents: [number, number], outlier: boolean) {
  const key = `${kind}/${exponents}/${outlier}`;
  if (!bests.has(key)) {
    const data = outlier ? { ...DATA, train: [...DATA.train, OUTLIER] } : DATA;
    let found = { test: Infinity, at: 0 };
    for (let t = 0; t <= 100; t++) {
      const test = runOn(data, methodOf(kind), lambdaAt(exponents, t)).test;
      if (test < found.test) found = { test, at: t };
    }
    bests.set(key, found);
  }
  return bests.get(key)!;
}

const kept = (w: number[]) => w.map((v) => v !== 0);
export const keptText = (w: number[]) => {
  const powers = POWERS.filter((_, j) => w[j] !== 0);
  return powers.length ? powers.map((k) => (k === 1 ? "x" : `x^${k}`)).join(", ") : tr("aucune", "none");
};
export const sameSet = (a: number[], b: number[]) => kept(a).every((v, j) => v === kept(b)[j]);

export function penaltyChallenges(kind: PenaltyKind, exponents: [number, number], start: number): PenaltyChallenge[] {
  const run = (id: PenaltyId, k: PenaltyKnobs) => penaltyRun(id, kind, exponents, k);
  const base: PenaltyKnobs = { t: start, drop: false };

  const lambdaChallenge = (id: "none" | "max", name: string, t: number, story: () => string): PenaltyChallenge => ({
    id, name, offers: ["t"], broken: { ...base, t },
    goal: tr("Ramenez l’erreur test à moins de 15 % du meilleur réglage de λ.", "Bring the test error to within 15% of the best setting of λ."),
    story,
    judge: (k) => {
      const now = run(id, k);
      const top = best(kind, exponents, false);
      const met = now.test <= top.test * TOLERANCE;
      return {
        measure: [tr("Erreur test", "Test error"), num(now.test)],
        figures: [[tr("Meilleure erreur test", "Best test error"), num(top.test)], [tr("Erreur entraînement", "Training error"), num(now.train)], [tr("Coefficients nuls", "Zero coefficients"), `${now.zeros} / ${now.weights.length}`]],
        repaired: met,
        status: repaired(met, tr("l’erreur test est à moins de 15 % de ce que la pénalité peut donner de mieux.", "the test error is within 15% of the best the penalty can give."),
          k.t < top.at ? tr(`l’erreur test vaut ${num(now.test)} pour ${num(now.train)} à l’entraînement : la pénalité est trop faible.`, `the test error is ${num(now.test)} against ${num(now.train)} in training: the penalty is too weak.`)
            : now.max === 0 ? tr("tous les coefficients sont nuls : le modèle prédit la moyenne quel que soit x.", "all the coefficients are zero: the model predicts the mean whatever x is.")
              : tr("les coefficients sont écrasés et la courbe s’aplatit : la pénalité est trop forte.", "the coefficients are crushed and the curve flattens: the penalty is too strong.")),
      };
    },
  });

  const list: PenaltyChallenge[] = [
    lambdaChallenge("none", tr("Retirer la pénalité", "Remove the penalty"), 0, () => {
      const now = run("none", { ...base, t: 0 });
      const top = best(kind, exponents, false);
      return tr(`Sans pénalité, le plus grand coefficient vaut ${num(now.max, 1)}. Erreur d’entraînement ${num(now.train)}, erreur test ${num(now.test)}, contre ${num(top.test)} avec la meilleure pénalité.`,
        `With no penalty, the largest coefficient is ${num(now.max, 1)}. Training error ${num(now.train)}, test error ${num(now.test)}, against ${num(top.test)} with the best penalty.`);
    }),
    lambdaChallenge("max", tr("Pénaliser à fond", "Penalize to the max"), 100, () => {
      const now = run("max", { ...base, t: 100 });
      const top = best(kind, exponents, false);
      return now.max === 0
        ? tr(`Tous les coefficients sont nuls : le modèle prédit la moyenne quel que soit x. Erreur test ${num(now.test)}, contre ${num(top.test)} avec la meilleure pénalité.`,
          `All the coefficients are zero: the model predicts the mean whatever x is. Test error ${num(now.test)}, against ${num(top.test)} with the best penalty.`)
        : tr(`Les coefficients sont écrasés (le plus grand vaut ${num(now.max)}) et la courbe s’aplatit. Erreur test ${num(now.test)}, contre ${num(top.test)} avec la meilleure pénalité.`,
          `The coefficients are crushed (the largest is ${num(now.max)}) and the curve flattens. Test error ${num(now.test)}, against ${num(top.test)} with the best penalty.`);
    }),
    {
      id: "outlier", name: tr("Un point aberrant", "An outlier"), offers: ["t", "drop"], broken: base,
      goal: tr("Revenez à moins de 15 % de l’erreur test du modèle sans le point aberrant.", "Get back to within 15% of the test error of the model without the outlier."),
      story: () => {
        const [clean, dirty] = [best(kind, exponents, false), best(kind, exponents, true)];
        return tr(`Un point aberrant ajouté à x = 0,12 : la meilleure erreur test possible passe de ${num(clean.test)} à ${num(dirty.test)}. Aucun λ n’y change grand-chose : c’est la donnée qui est fausse.`,
          `An outlier added at x = 0.12: the best possible test error goes from ${num(clean.test)} to ${num(dirty.test)}. No λ changes much: it is the data that is wrong.`);
      },
      judge: (k) => {
        const now = run("outlier", k);
        const goal = best(kind, exponents, false).test * TOLERANCE;
        const met = now.test <= goal;
        return {
          measure: [tr("Erreur test", "Test error"), num(now.test)],
          figures: [[tr("Seuil visé", "Target threshold"), num(goal)], [tr("Erreur entraînement", "Training error"), num(now.train)]],
          repaired: met,
          status: repaired(met, k.drop ? tr("sans le point aberrant, l’erreur test revient là où elle était.", "without the outlier, the test error is back where it was.") : tr("avec ce λ, le point aberrant ne gêne presque plus.", "with this λ, the outlier hardly gets in the way any more."),
            k.drop ? tr("le point est retiré mais λ n’est pas bien réglé.", "the point is removed but λ is not well set.") : tr("le point aberrant tire encore la courbe : la pénalité seule ne le rattrape pas.", "the outlier still pulls the curve: the penalty alone does not make up for it.")),
        };
      },
    },
  ];

  if (kind !== "ridge") {
    list.push({
      id: "selection", name: tr("La sélection à l’épreuve", "Selection put to the test"), offers: ["t"], broken: { ...base, t: 40 },
      goal: tr("Gardez exactement les mêmes variables sur les deux échantillons, et au moins une.", "Keep exactly the same features on both samples, and at least one."),
      story: () => {
        const k = { ...base, t: 40 };
        return tr(`Même relation, nouvel échantillon, même λ. Variables gardées sur le premier : ${keptText(run("selection", k).weights)}. Sur le second : ${keptText(otherRun(kind, exponents, k).weights)}.`,
          `Same relationship, new sample, same λ. Features kept on the first: ${keptText(run("selection", k).weights)}. On the second: ${keptText(otherRun(kind, exponents, k).weights)}.`);
      },
      judge: (k) => {
        const [one, two] = [run("selection", k), otherRun(kind, exponents, k)];
        const met = sameSet(one.weights, two.weights) && one.zeros < one.weights.length;
        return {
          measure: [tr("Variables gardées, premier échantillon", "Features kept, first sample"), `${one.weights.length - one.zeros} / ${one.weights.length}`],
          figures: [[tr("Second échantillon", "Second sample"), `${two.weights.length - two.zeros} / ${two.weights.length}`], [tr("Mêmes variables", "Same features"), sameSet(one.weights, two.weights) ? tr("oui", "yes") : tr("non", "no")]],
          repaired: met,
          status: repaired(met, tr(`les deux échantillons gardent ${keptText(one.weights)}.`, `both samples keep ${keptText(one.weights)}.`),
            one.zeros === one.weights.length ? tr("plus aucune variable n’est gardée.", "no feature is kept any more.") : tr("les deux échantillons ne gardent pas les mêmes variables.", "the two samples do not keep the same features.")),
        };
      },
    });
  }
  return list;
}
