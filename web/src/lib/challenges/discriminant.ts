import type { Row } from "../demos/cart";
import { repaired, type Challenge } from "../challenge";
import { errorOf, fit, fresh, meanError, sample, type Kind, type Model, type Priors, type World } from "../demos/discriminant";
import { percentOf } from "../format";
import { tr } from "../i18n";

// The broken discriminant models, each on the data its fiche opens with.

export const SHAPE = { world: "different" as World, seed: 5, n: 60, limit: 0.22 };
export const FEW = { world: "shared" as World, seed: 3, sizes: [6, 12, 20, 40], reps: 30, limit: 0.16 };
export const SKEW = { world: "shared" as World, seed: 3, majority: 108, minority: 12, mix: 0.1 };
const percent = (v: number) => percentOf(v, 0);

export type DiscKnobs = { kind: Kind; n: number; priors: Priors };
export type DiscId = "shape" | "few" | "skew";
export type DiscChallenge = Challenge<DiscKnobs> & { id: DiscId; offers: (keyof DiscKnobs)[] };

const trainCache = new Map<string, Row[]>();
/** A training set, drawn once. */
export function trainOf(world: World, seed: number, n0: number, n1: number): Row[] {
  const key = `${world}/${seed}/${n0}/${n1}`;
  if (!trainCache.has(key)) trainCache.set(key, sample(world, seed, n0, n1));
  return trainCache.get(key)!;
}
const testCache = new Map<string, Row[]>();
export function testOf(world: World, mix = 0.5): Row[] {
  const key = `${world}/${mix}`;
  if (!testCache.has(key)) testCache.set(key, fresh(world, 1, mix));
  return testCache.get(key)!;
}
const averageCache = new Map<string, number>();
/** The mean error over several draws of the training set. */
export function averaged(world: World, kind: Kind, n: number, reps: number, priors: Priors = "estimated"): number {
  const key = `${world}/${kind}/${n}/${reps}/${priors}`;
  if (!averageCache.has(key)) averageCache.set(key, meanError(world, kind, n, reps, priors));
  return averageCache.get(key)!;
}

/** The model of a challenge, as its knobs leave it. */
export function modelOf(id: DiscId, k: DiscKnobs): Model {
  if (id === "shape") return fit(trainOf(SHAPE.world, SHAPE.seed, SHAPE.n, SHAPE.n), k.kind);
  if (id === "few") return fit(trainOf(FEW.world, FEW.seed, k.n, k.n), k.kind);
  return fit(trainOf(SKEW.world, SKEW.seed, SKEW.majority, SKEW.minority), k.kind, k.priors);
}
/** The rows a challenge's model was fitted on. */
export function rowsOf(id: DiscId, k: DiscKnobs): Row[] {
  if (id === "shape") return trainOf(SHAPE.world, SHAPE.seed, SHAPE.n, SHAPE.n);
  if (id === "few") return trainOf(FEW.world, FEW.seed, k.n, k.n);
  return trainOf(SKEW.world, SKEW.seed, SKEW.majority, SKEW.minority);
}

const BASE: DiscKnobs = { kind: "lda", n: FEW.sizes[0], priors: "equal" };
const name = (k: Kind) => (k === "lda" ? tr("LDA", "LDA") : tr("QDA", "QDA"));

export const DISC_CHALLENGES: DiscChallenge[] = [
  {
    id: "shape", name: tr("Une frontière droite pour des formes différentes", "A straight boundary for different shapes"), offers: ["kind"], broken: BASE,
    goal: tr(`Ramenez l’erreur sur des points neufs sous ${percent(SHAPE.limit)}.`, `Bring the error on fresh points under ${percent(SHAPE.limit)}.`),
    story: () => {
      const err = errorOf(testOf(SHAPE.world), modelOf("shape", BASE).field);
      return tr(`Une classe est un petit nuage rond, l’autre un grand nuage oblong qui l’entoure : leurs centres sont presque les mêmes. L’analyse linéaire, qui donne la même forme aux deux, ne peut tracer qu’une droite : elle se trompe ${percent(err)} du temps.`,
        `One class is a small round cloud, the other a large oblong cloud around it: their centres are almost the same. Linear analysis, which gives both the same shape, can only draw a line: it is wrong ${percent(err)} of the time.`);
    },
    judge: (k) => {
      const model = modelOf("shape", k);
      const err = errorOf(testOf(SHAPE.world), model.field);
      const met = err <= SHAPE.limit;
      return {
        measure: [tr("Erreur sur des points neufs", "Error on fresh points"), percent(err)],
        figures: [[tr("Erreur d’entraînement", "Training error"), percent(errorOf(rowsOf("shape", k), model.field))], [tr("Modèle", "Model"), name(k.kind)]],
        repaired: met,
        status: repaired(met, tr(`${name(k.kind)} se trompe ${percent(err)} du temps sur des points neufs.`, `${name(k.kind)} is wrong ${percent(err)} of the time on fresh points.`),
          tr(`${name(k.kind)} se trompe encore ${percent(err)} du temps.`, `${name(k.kind)} is still wrong ${percent(err)} of the time.`)),
      };
    },
  },
  {
    id: "few", name: tr("Trop peu de points pour QDA", "Too few points for QDA"), offers: ["kind", "n"], broken: { ...BASE, kind: "qda" },
    goal: tr(`Ramenez l’erreur moyenne sur des points neufs sous ${percent(FEW.limit)}.`, `Bring the mean error on fresh points under ${percent(FEW.limit)}.`),
    story: () => {
      const [qda, lda] = [averaged(FEW.world, "qda", FEW.sizes[0], FEW.reps), averaged(FEW.world, "lda", FEW.sizes[0], FEW.reps)];
      return tr(`Les deux classes ont la même forme, mais on n’a que ${FEW.sizes[0]} points de chacune. QDA estime une covariance par classe, soit six nombres à tirer de ${FEW.sizes[0]} points ; sur ${FEW.reps} tirages, elle se trompe en moyenne ${percent(qda)} du temps, contre ${percent(lda)} pour LDA.`,
        `Both classes have the same shape, but there are only ${FEW.sizes[0]} points of each. QDA estimates one covariance per class, six numbers to draw from ${FEW.sizes[0]} points; over ${FEW.reps} draws, it is wrong ${percent(qda)} of the time on average, against ${percent(lda)} for LDA.`);
    },
    judge: (k) => {
      const err = averaged(FEW.world, k.kind, k.n, FEW.reps);
      const met = err <= FEW.limit;
      return {
        measure: [tr(`Erreur moyenne sur ${FEW.reps} tirages`, `Mean error over ${FEW.reps} draws`), percent(err)],
        figures: [[tr("Points par classe", "Points per class"), String(k.n)], [tr("Modèle", "Model"), name(k.kind)]],
        repaired: met,
        status: repaired(met, tr(`${name(k.kind)} avec ${k.n} points par classe se trompe ${percent(err)} du temps en moyenne.`, `${name(k.kind)} with ${k.n} points per class is wrong ${percent(err)} of the time on average.`),
          tr(`${name(k.kind)} avec ${k.n} points par classe se trompe encore ${percent(err)} du temps.`, `${name(k.kind)} with ${k.n} points per class is still wrong ${percent(err)} of the time.`)),
      };
    },
  },
  {
    id: "skew", name: tr("Des classes déséquilibrées", "Unbalanced classes"), offers: ["priors"], broken: BASE,
    goal: tr(`Faites mieux qu’un modèle qui répondrait toujours la classe fréquente, qui se trompe ${percent(SKEW.mix)} du temps.`, `Do better than a model that always answers the frequent class, which is wrong ${percent(SKEW.mix)} of the time.`),
    story: () => {
      const err = errorOf(testOf(SKEW.world, SKEW.mix), modelOf("skew", BASE).field);
      return tr(`Une classe sur dix seulement. LDA a été réglée sur des classes également probables (50 / 50), alors que ${percent(1 - SKEW.mix)} des points sont de l’autre : elle répond la petite classe bien trop souvent, et se trompe ${percent(err)} du temps, plus qu’en répondant toujours la grande (${percent(SKEW.mix)}).`,
        `Only one class in ten. LDA was set for equally likely classes (50 / 50), when ${percent(1 - SKEW.mix)} of the points are of the other: it answers the small class far too often, and is wrong ${percent(err)} of the time, more than by always answering the large one (${percent(SKEW.mix)}).`);
    },
    judge: (k) => {
      const model = modelOf("skew", { ...k, kind: "lda" });
      const test = testOf(SKEW.world, SKEW.mix);
      const err = errorOf(test, model.field);
      const small = test.filter((r) => r.y === 1);
      const recall = 1 - errorOf(small, model.field);
      const met = err < SKEW.mix;
      return {
        measure: [tr("Erreur sur des points neufs", "Error on fresh points"), percent(err)],
        figures: [[tr("Petite classe reconnue", "Small class recognized"), percent(recall)], [tr("Priors", "Priors"), k.priors === "equal" ? tr("égaux", "equal") : tr("estimés", "estimated")]],
        repaired: met,
        status: repaired(met, tr(`l’erreur est ${percent(err)}, sous les ${percent(SKEW.mix)} d’une réponse toujours « grande classe ».`, `the error is ${percent(err)}, under the ${percent(SKEW.mix)} of an always-“large class” answer.`),
          tr(`l’erreur est ${percent(err)}, au-dessus des ${percent(SKEW.mix)} d’une réponse toujours « grande classe ».`, `the error is ${percent(err)}, above the ${percent(SKEW.mix)} of an always-“large class” answer.`)),
      };
    },
  },
];
