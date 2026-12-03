import { repaired, type Challenge } from "../challenge";
import { design, fit, makeCurveData, meanSquaredError, POWERS, type Design, type Method, type Point } from "../demos/penalized";
import { fr } from "../format";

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
export const lambdaAt = (exponents: [number, number], t: number) => 10 ** (exponents[0] + ((exponents[1] - exponents[0]) * t) / 100);

const DATA = makeCurveData(SAMPLE.seed);
const OTHER = makeCurveData(SAMPLE.other);

type Run = { model: Design; weights: number[]; train: number; test: number; max: number; zeros: number };
const runOn = (data: { train: Point[]; test: Point[] }, method: Method, lambda: number): Run => {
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
function best(kind: PenaltyKind, exponents: [number, number], outlier: boolean) {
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
const keptText = (w: number[]) => {
  const powers = POWERS.filter((_, j) => w[j] !== 0);
  return powers.length ? powers.map((k) => (k === 1 ? "x" : `x^${k}`)).join(", ") : "aucune";
};
const sameSet = (a: number[], b: number[]) => kept(a).every((v, j) => v === kept(b)[j]);

export function penaltyChallenges(kind: PenaltyKind, exponents: [number, number], start: number): PenaltyChallenge[] {
  const run = (id: PenaltyId, k: PenaltyKnobs) => penaltyRun(id, kind, exponents, k);
  const base: PenaltyKnobs = { t: start, drop: false };

  const lambdaChallenge = (id: "none" | "max", name: string, t: number, story: () => string): PenaltyChallenge => ({
    id, name, offers: ["t"], broken: { ...base, t },
    goal: "Ramenez l’erreur test à moins de 15 % du meilleur réglage de λ.",
    story,
    judge: (k) => {
      const now = run(id, k);
      const top = best(kind, exponents, false);
      const met = now.test <= top.test * TOLERANCE;
      return {
        measure: ["Erreur test", fr(now.test)],
        figures: [["Meilleure erreur test", fr(top.test)], ["Erreur entraînement", fr(now.train)], ["Coefficients nuls", `${now.zeros} / ${now.weights.length}`]],
        repaired: met,
        status: repaired(met, "l’erreur test est à moins de 15 % de ce que la pénalité peut donner de mieux.",
          k.t < top.at ? `l’erreur test vaut ${fr(now.test)} pour ${fr(now.train)} à l’entraînement : la pénalité est trop faible.`
            : now.max === 0 ? "tous les coefficients sont nuls : le modèle prédit la moyenne quel que soit x."
              : "les coefficients sont écrasés et la courbe s’aplatit : la pénalité est trop forte."),
      };
    },
  });

  const list: PenaltyChallenge[] = [
    lambdaChallenge("none", "Retirer la pénalité", 0, () => {
      const now = run("none", { ...base, t: 0 });
      const top = best(kind, exponents, false);
      return `Sans pénalité, le plus grand coefficient vaut ${fr(now.max, 1)}. Erreur d’entraînement ${fr(now.train)}, erreur test ${fr(now.test)}, contre ${fr(top.test)} avec la meilleure pénalité.`;
    }),
    lambdaChallenge("max", "Pénaliser à fond", 100, () => {
      const now = run("max", { ...base, t: 100 });
      const top = best(kind, exponents, false);
      return now.max === 0
        ? `Tous les coefficients sont nuls : le modèle prédit la moyenne quel que soit x. Erreur test ${fr(now.test)}, contre ${fr(top.test)} avec la meilleure pénalité.`
        : `Les coefficients sont écrasés (le plus grand vaut ${fr(now.max)}) et la courbe s’aplatit. Erreur test ${fr(now.test)}, contre ${fr(top.test)} avec la meilleure pénalité.`;
    }),
    {
      id: "outlier", name: "Un point aberrant", offers: ["t", "drop"], broken: base,
      goal: "Revenez à moins de 15 % de l’erreur test du modèle sans le point aberrant.",
      story: () => {
        const [clean, dirty] = [best(kind, exponents, false), best(kind, exponents, true)];
        return `Un point aberrant ajouté à x = 0,12 : la meilleure erreur test possible passe de ${fr(clean.test)} à ${fr(dirty.test)}. Aucun λ n’y change grand-chose : c’est la donnée qui est fausse.`;
      },
      judge: (k) => {
        const now = run("outlier", k);
        const goal = best(kind, exponents, false).test * TOLERANCE;
        const met = now.test <= goal;
        return {
          measure: ["Erreur test", fr(now.test)],
          figures: [["Seuil visé", fr(goal)], ["Erreur entraînement", fr(now.train)]],
          repaired: met,
          status: repaired(met, k.drop ? "sans le point aberrant, l’erreur test revient là où elle était." : "avec ce λ, le point aberrant ne gêne presque plus.",
            k.drop ? "le point est retiré mais λ n’est pas bien réglé." : "le point aberrant tire encore la courbe : la pénalité seule ne le rattrape pas."),
        };
      },
    },
  ];

  if (kind !== "ridge") {
    list.push({
      id: "selection", name: "La sélection à l’épreuve", offers: ["t"], broken: { ...base, t: 40 },
      goal: "Gardez exactement les mêmes variables sur les deux échantillons, et au moins une.",
      story: () => {
        const k = { ...base, t: 40 };
        return `Même relation, nouvel échantillon, même λ. Variables gardées sur le premier : ${keptText(run("selection", k).weights)}. Sur le second : ${keptText(otherRun(kind, exponents, k).weights)}.`;
      },
      judge: (k) => {
        const [one, two] = [run("selection", k), otherRun(kind, exponents, k)];
        const met = sameSet(one.weights, two.weights) && one.zeros < one.weights.length;
        return {
          measure: ["Variables gardées, premier échantillon", `${one.weights.length - one.zeros} / ${one.weights.length}`],
          figures: [["Second échantillon", `${two.weights.length - two.zeros} / ${two.weights.length}`], ["Mêmes variables", sameSet(one.weights, two.weights) ? "oui" : "non"]],
          repaired: met,
          status: repaired(met, `les deux échantillons gardent ${keptText(one.weights)}.`,
            one.zeros === one.weights.length ? "plus aucune variable n’est gardée." : "les deux échantillons ne gardent pas les mêmes variables."),
        };
      },
    });
  }
  return list;
}
