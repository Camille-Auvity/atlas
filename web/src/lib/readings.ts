// The sentence of each result card. Every claim is drawn from figures the page has computed.
import { TARGET } from "./demos/descent";
import { oneStandardError } from "./demos/foundations";
import { euros, money, num, missedBy, percentOf, powers, thousandths, tiny } from "./format";
import { FNS, GOAL, NAMES, type Fn } from "./demos/activations";
import { timesText } from "./times";
import type { Walk } from "./demos/backprop";
import type { Source, Unit, Writing } from "./demos/scaling";
import type { Alone, Model, Pair } from "./demos/boundaries";
import { FLAT, NEAR, type Spot } from "./demos/mountain";
import { SIZES, type Degree as RuleDegree, type Input as RuleInput } from "./demos/model";
import type { Order as EncodingOrder, Scheme as EncodingScheme, TargetScheme as EncodingTarget } from "./demos/encoding";
import { LOCALE, tr } from "./i18n";
import { dmath } from "./dmath";

const several = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;
/** An English count: "1 entry", "0 entries", "3 entries". */
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const percent = (v: number) => percentOf(v, 1);
const average = (values: number[]) => values.reduce((t, v) => t + v, 0) / values.length;

export function testReading(gap: number, se: number): string {
  if (gap > 1.96 * se) return tr("Le test est nettement plus dur que l’entraînement : le modèle généralise moins bien qu’il ne le laisse croire.", "The test set is clearly harder than the training set: the model generalizes worse than it seems.");
  if (gap < -1.96 * se) return tr("Le test ressort nettement plus facile que l’entraînement : cela tient à ce découpage.", "The test set comes out clearly easier than the training set: that comes down to this particular split.");
  return tr("L’écart avec l’entraînement reste dans l’incertitude : on ne peut pas conclure qu’il existe.", "The gap with training stays within the uncertainty: you can’t conclude that it exists.");
}

export function biasReading(draws: number, bias2: number, variance: number, noise2: number): string {
  if (draws < 2) return tr("Un seul tirage : la variance ne se mesure pas encore.", "A single draw: the variance can’t be measured yet.");
  if (noise2 > bias2 + variance) return tr("L’essentiel de l’erreur vient du bruit, qu’aucun modèle ne peut enlever.", "Most of the error comes from noise, which no model can remove.");
  if (bias2 > variance) return tr("Le biais domine : le modèle rate la vraie relation de la même façon à chaque tirage.", "Bias dominates: the model misses the true relationship in the same way on every draw.");
  return tr("La variance domine : la courbe change beaucoup d’un échantillon à l’autre.", "Variance dominates: the curve changes a lot from one sample to the next.");
}

export function foldsReading(degree: number, curve: Parameters<typeof oneStandardError>[0]): string {
  const current = curve.find((c) => c.degree === degree)!;
  if (!Number.isFinite(current.mean)) return tr("Aucun bloc n’a assez de points pour ce degré.", "No fold has enough points for this degree.");
  const top = curve.find((c) => c.degree === oneStandardError(curve).best)!;
  if (top.degree === degree) return tr("C’est le degré qui obtient le meilleur score.", "This is the degree with the best score.");
  const margin = Number.isFinite(top.se) ? top.se : 0;
  return current.mean <= top.mean + margin
    ? tr(`À moins d’une erreur type du meilleur score (degré ${top.degree}) : ce choix se défend aussi.`, `Within one standard error of the best score (degree ${top.degree}): this choice holds up too.`)
    : tr(`Plus d’une erreur type au-dessus du meilleur score, obtenu au degré ${top.degree}.`, `More than one standard error above the best score, reached at degree ${top.degree}.`);
}

export function lineReading(loss: number, floor: number): string {
  if (loss <= floor * 1.005 + 1e-9) return tr("Votre droite atteint la perte minimale : aucune droite ne fait sensiblement mieux.", "Your line reaches the minimum loss: no line does noticeably better.");
  if (floor < 1e-9) return tr("Il existe une droite qui passe exactement par les points : la vôtre en est encore loin.", "A line exists that passes exactly through the points: yours is still far from it.");
  const ratio = loss / floor;
  if (ratio < 1.1) return tr("Tout près : à moins de 10 % de la perte minimale.", "Very close: within 10% of the minimum loss.");
  return tr(`Il reste de la marge : votre perte vaut ${num(ratio, 1)} fois la perte minimale.`, `There is room left: your loss is ${num(ratio, 1)} times the minimum loss.`);
}

/** What a fitted curve does, in the words of the fiche: too stiff, too supple, or just right, from its errors on the training points and on fresh ones. */
export function curveReading({ size, points, train, fresh, floor }: { size: number; points: number; train: number; fresh: number; floor: number }): string {
  const bad = (v: number) => (v >= 100 ? powers(v) : num(v, 3));
  const times = (v: number) => (v >= 1000 ? tr("plus de mille fois", "over a thousand times") : v >= 100 ? tr("des centaines de fois", "hundreds of times") : tr(`${num(v, 1)} fois`, `${num(v, 1)} times`));
  if (fresh > 3 * floor && train > 2 * floor) {
    return tr(`Trop raide : avec ${size} coefficients, la courbe ne peut pas suivre les bosses, et se trompe déjà sur ses propres points (${bad(train)}). Sur des points neufs : ${bad(fresh)}, soit ${times(fresh / floor)} l’erreur du bruit seul.`,
      `Too stiff: with ${size} coefficients, the curve cannot follow the bends, and is already wrong on its own points (${bad(train)}). On fresh points: ${bad(fresh)}, ${times(fresh / floor)} the error of the noise alone.`);
  }
  if (fresh > 3 * floor) {
    return tr(`Trop souple : ${size} coefficients pour ${points} points, la courbe colle aux points d’entraînement (${bad(train)}) et se tord entre eux. Sur des points neufs : ${bad(fresh)}, soit ${times(fresh / Math.max(train, 1e-9))} plus.`,
      `Too supple: ${size} coefficients for ${points} points, the curve hugs the training points (${bad(train)}) and twists between them. On fresh points: ${bad(fresh)}, ${times(fresh / Math.max(train, 1e-9))} more.`);
  }
  if (fresh <= 1.5 * floor) {
    return tr(`Juste : la courbe suit la forme sans suivre le bruit. L’erreur sur des points neufs (${bad(fresh)}) est proche du plancher que le bruit impose (${bad(floor)}).`,
      `Just right: the curve follows the shape without following the noise. The error on fresh points (${bad(fresh)}) is close to the floor the noise sets (${bad(floor)}).`);
  }
  return tr(`Correct, pas optimal : l’erreur sur des points neufs (${bad(fresh)}) vaut ${times(fresh / floor)} le plancher du bruit (${bad(floor)}).`,
    `Fine, not the best: the error on fresh points (${bad(fresh)}) is ${times(fresh / floor)} the floor of the noise (${bad(floor)}).`);
}

/** What a quantile line does: the share of points it leaves under it against the share asked, and how its slope compares to the least squares one. */
export function quantileReading({ tau, under, slope, meanSlope }: { tau: number; under: number; slope: number; meanSlope: number }): string {
  const asked = percentOf(tau, 0);
  const left = tr(`La droite laisse ${percentOf(under, 0)} des points en dessous d’elle, pour ${asked} visés.`, `The line leaves ${percentOf(under, 0)} of the points under it, for ${asked} aimed at.`);
  if (Math.abs(slope - meanSlope) > 0.15) {
    return tr(`${left} Sa pente (${num(slope, 2)}) s’écarte de celle des moindres carrés (${num(meanSlope, 2)}) : le bruit n’est pas le même partout.`,
      `${left} Its slope (${num(slope, 2)}) differs from the least squares one (${num(meanSlope, 2)}): the noise is not the same everywhere.`);
  }
  return tr(`${left} Sa pente (${num(slope, 2)}) ressemble à celle des moindres carrés (${num(meanSlope, 2)}).`, `${left} Its slope (${num(slope, 2)}) is close to the least squares one (${num(meanSlope, 2)}).`);
}

/** What a band holds in each third of the chart, against the share it was set to hold. */
export function bandReading({ method, target, shares }: { method: "mean" | "quantile"; target: number; shares: [number, number, number] }): string {
  const [l, m, r] = shares;
  const goal = percentOf(target, 0);
  const worst = Math.max(...shares.map((v) => Math.abs(v - target)));
  const said = tr(`${percentOf(l, 0)}, ${percentOf(m, 0)} et ${percentOf(r, 0)}`, `${percentOf(l, 0)}, ${percentOf(m, 0)} and ${percentOf(r, 0)}`);
  if (worst <= 0.08) {
    return tr(`La bande tient ${said} des points neufs, de gauche à droite : près des ${goal} visés partout.`, `The band holds ${said} of the fresh points, from left to right: close to the ${goal} aimed at everywhere.`);
  }
  if (method === "mean") {
    return tr(`Largeur constante : ${percentOf(l, 0)} des points neufs à gauche et ${percentOf(r, 0)} à droite, pour ${goal} visés. Trop large là où le bruit est faible, trop étroite là où il est fort.`,
      `Constant width: ${percentOf(l, 0)} of the fresh points on the left and ${percentOf(r, 0)} on the right, for ${goal} aimed at. Too wide where the noise is weak, too narrow where it is strong.`);
  }
  return tr(`Les deux droites suivent le bruit, mais elles bougent d’un tirage à l’autre : ${said} des points neufs, de gauche à droite, pour ${goal} visés.`,
    `The two lines follow the noise, but they move from one draw to the next: ${said} of the fresh points, from left to right, for ${goal} aimed at.`);
}

/** What a count model does: where it goes lowest, the factor a unit of x multiplies the rate by, and how its error compares. */
export function countReading({ model, lowest, slope, error, lineError }: { model: "linear" | "poisson"; lowest: number; slope: number; error: number; lineError: number }): string {
  if (model === "linear") {
    return lowest < 0
      ? tr(`Une droite prévoit jusqu’à ${num(lowest, 2)} au bord gauche : un compte négatif, qui n’existe pas. Sa pente (${num(slope, 2)}) est un nombre de comptes de plus par unité de x, le même partout.`,
        `A line predicts down to ${num(lowest, 2)} at the left edge: a negative count, which does not exist. Its slope (${num(slope, 2)}) is a number of extra counts per unit of x, the same everywhere.`)
      : tr(`Cette droite reste positive sur le graphique (${num(lowest, 2)} au plus bas), mais elle le doit au hasard de ces points : sa pente est la même partout, alors que les comptes montent par paliers.`,
        `This line stays positive on the chart (${num(lowest, 2)} at its lowest), but it owes that to the luck of these points: its slope is the same everywhere, while counts climb in steps.`);
  }
  const factor = tr(`Chaque unité de x multiplie le taux par ${num(dmath.exp(slope), 2)} (e à la puissance ${num(slope, 2)}).`, `Each unit of x multiplies the rate by ${num(dmath.exp(slope), 2)} (e to the power ${num(slope, 2)}).`);
  const compare = error < lineError
    ? tr(`Sur des comptes neufs, l’erreur est ${num(error, 2)}, contre ${num(lineError, 2)} pour une droite.`, `On fresh counts, the error is ${num(error, 2)}, against ${num(lineError, 2)} for a line.`)
    : tr(`Sur des comptes neufs, l’erreur est ${num(error, 2)}, pas mieux qu’une droite (${num(lineError, 2)}).`, `On fresh counts, the error is ${num(error, 2)}, no better than a line (${num(lineError, 2)}).`);
  return tr(`La moyenne reste positive, ${num(lowest, 2)} au plus bas. ${factor} ${compare}`, `The mean stays positive, ${num(lowest, 2)} at its lowest. ${factor} ${compare}`);
}

/** What the dispersion says about the intervals of a Poisson regression. */
export function dispersionReading({ phi, se, seScaled }: { phi: number; se: number; seScaled: number }): string {
  if (phi < 1.3) {
    return tr(`Dispersion ${num(phi, 1)} : les comptes varient comme leur moyenne, ce que suppose Poisson. L’intervalle classique (± ${num(1.96 * se, 2)}) est le bon.`,
      `Dispersion ${num(phi, 1)}: the counts vary like their mean, which is what Poisson assumes. The classic interval (± ${num(1.96 * se, 2)}) is the right one.`);
  }
  return tr(`Dispersion ${num(phi, 1)} : les comptes varient ${num(phi, 1)} fois plus que leur moyenne. L’intervalle classique (± ${num(1.96 * se, 2)}) est trop étroit ; corrigé, il devient ± ${num(1.96 * seScaled, 2)}.`,
    `Dispersion ${num(phi, 1)}: the counts vary ${num(phi, 1)} times more than their mean. The classic interval (± ${num(1.96 * se, 2)}) is too narrow; scaled, it becomes ± ${num(1.96 * seScaled, 2)}.`);
}

/** What ignoring the observation time does to the slope. */
export function exposureReading({ offset, slope, truth }: { offset: boolean; slope: number; truth: number }): string {
  const gap = slope - truth;
  if (offset) {
    return Math.abs(gap) <= 0.25
      ? tr(`Avec la durée en décalage, la pente lue (${num(slope, 2)}) est proche de la vraie (${num(truth, 2)}) : le modèle compte des taux, pas des comptes bruts.`, `With the time as an offset, the slope read (${num(slope, 2)}) is close to the true one (${num(truth, 2)}): the model counts rates, not raw counts.`)
      : tr(`Même avec la durée en décalage, la pente lue (${num(slope, 2)}) s’écarte de la vraie (${num(truth, 2)}) : le hasard de ces points pèse encore.`, `Even with the time as an offset, the slope read (${num(slope, 2)}) is off the true one (${num(truth, 2)}): the luck of these points still weighs.`);
  }
  return Math.abs(gap) > 0.25
    ? tr(`Les durées sont ignorées : la pente lue (${num(slope, 2)}) est ${gap > 0 ? "plus forte" : "plus faible"} que la vraie (${num(truth, 2)}), parce que les comptes les plus longs sont aussi ceux où x est grand.`, `The times are ignored: the slope read (${num(slope, 2)}) is ${gap > 0 ? "steeper" : "gentler"} than the true one (${num(truth, 2)}), because the longest counts are also those where x is large.`)
    : tr(`Les durées sont ignorées, mais la pente lue (${num(slope, 2)}) reste proche de la vraie (${num(truth, 2)}) sur ces points.`, `The times are ignored, but the slope read (${num(slope, 2)}) stays close to the true one (${num(truth, 2)}) on these points.`);
}

/** What a discriminant model does against the other one: who is wrong less often, and why. */
export function discriminantReading({ kind, world, n, error, other }: { kind: "lda" | "qda"; world: "shared" | "different"; n: number; error: number; other: number }): string {
  const mine = kind === "lda" ? "LDA" : "QDA";
  const theirs = kind === "lda" ? "QDA" : "LDA";
  const both = tr(`${mine} se trompe ${percentOf(error, 0)} du temps sur des points neufs, ${theirs} ${percentOf(other, 0)}`, `${mine} is wrong ${percentOf(error, 0)} of the time on fresh points, ${theirs} ${percentOf(other, 0)}`);
  if (Math.abs(error - other) < 0.015) {
    return tr(`${both} : à peu près autant. Ici, la forme commune suffit, et le modèle le plus simple n’a rien à envier à l’autre.`, `${both}: about as often. Here, the shared shape is enough, and the simpler model has nothing to envy the other.`);
  }
  if (error < other) {
    if (kind === "qda" && world === "different") return tr(`${both}. Les nuages n’ont pas la même forme : une frontière courbe les sépare, une droite non.`, `${both}. The clouds do not have the same shape: a curved boundary separates them, a line does not.`);
    if (kind === "lda") return tr(`${both}. Avec ${n} points par classe, une seule covariance, estimée sur tous les points, vaut mieux que deux estimées chacune sur ${n}.`, `${both}. With ${n} points per class, a single covariance, estimated on all the points, beats two estimated on ${n} each.`);
    return tr(`${both}. Sur ce tirage, la courbe colle un peu mieux aux points ; les formes diffèrent à peine, c’est surtout du hasard.`, `${both}. On this draw, the curve fits the points a little better; the shapes hardly differ, it is mostly luck.`);
  }
  if (kind === "lda" && world === "different") return tr(`${both}. Une droite ne peut pas séparer un petit nuage d’un grand nuage qui l’entoure.`, `${both}. A line cannot separate a small cloud from a large cloud around it.`);
  if (kind === "qda") return tr(`${both}. QDA estime une covariance par classe, six nombres de plus à tirer de ${n} points par classe : trop pour si peu.`, `${both}. QDA estimates one covariance per class, six more numbers to draw from ${n} points per class: too many for so few.`);
  return tr(`${both}. Sur ce tirage, une droite est un peu moins bonne ; les formes diffèrent à peine, c’est surtout du hasard.`, `${both}. On this draw, a line is a little worse; the shapes hardly differ, it is mostly luck.`);
}

/** What the number of points per class does to the two models. */
export function pointsReading({ n, lda, qda }: { n: number; lda: number; qda: number }): string {
  const both = tr(`Avec ${n} points par classe, LDA se trompe ${percentOf(lda, 0)} du temps, QDA ${percentOf(qda, 0)}`, `With ${n} points per class, LDA is wrong ${percentOf(lda, 0)} of the time, QDA ${percentOf(qda, 0)}`);
  if (Math.abs(qda - lda) < 0.015) return tr(`${both} : à peu près autant. Assez de points pour estimer les covariances de QDA, qui n’a plus rien à perdre.`, `${both}: about as often. Enough points to estimate the covariances of QDA, which no longer has anything to lose.`);
  if (qda > lda) return tr(`${both}. QDA estime une covariance par classe : sur si peu de points, elles sont mal connues et la frontière se laisse tromper.`, `${both}. QDA estimates one covariance per class: on so few points, they are poorly known and the boundary is fooled.`);
  return tr(`${both}. Les formes diffèrent assez pour que la frontière courbe de QDA vaille ses paramètres en plus, même avec ${n} points.`, `${both}. The shapes differ enough for the curved boundary of QDA to be worth its extra parameters, even with ${n} points.`);
}

/** What the priors of the classes do when one class is rare. */
export function priorsReading({ priors, error, always, recall }: { priors: "estimated" | "equal"; error: number; always: number; recall: number }): string {
  const head = tr(`Erreur ${percentOf(error, 0)}, contre ${percentOf(always, 0)} pour une réponse toujours « grande classe » ; la petite classe est reconnue ${percentOf(recall, 0)} du temps`,
    `Error ${percentOf(error, 0)}, against ${percentOf(always, 0)} for an always-“large class” answer; the small class is recognized ${percentOf(recall, 0)} of the time`);
  if (priors === "equal") {
    return error > always
      ? tr(`${head}. Avec des classes supposées également probables, la frontière est trop proche de la grande classe : on répond « petite classe » bien trop souvent.`, `${head}. With classes assumed equally likely, the boundary lies too close to the large class: “small class” is answered far too often.`)
      : tr(`${head}. Des classes supposées également probables rendent la petite classe plus facile à reconnaître, au prix de fausses alertes sur la grande.`, `${head}. Classes assumed equally likely make the small class easier to recognize, at the cost of false alarms on the large one.`);
  }
  return error < always
    ? tr(`${head}. Les proportions des classes déplacent la frontière vers la petite : l’erreur baisse, mais une part de la petite classe est manquée, et c’est souvent elle qui compte.`, `${head}. The proportions of the classes move the boundary toward the small one: the error falls, but a share of the small class is missed, and it is often the one that matters.`)
    : tr(`${head}. Les proportions des classes ne suffisent pas ici à faire mieux qu’une réponse constante.`, `${head}. The proportions of the classes are not enough here to do better than a constant answer.`);
}

/** What the recipe does against the other one: the error, the leaves, and the cuts compared. */
export function extraReading({ recipe, error, other, leaves, cuts, otherCuts, n }: { recipe: "forest" | "extra"; error: number; other: number; leaves: number; cuts: number; otherCuts: number; n: number }): string {
  const times = Math.round(Math.max(cuts, otherCuts) / Math.max(1, Math.min(cuts, otherCuts)));
  if (recipe === "extra") {
    const head = tr(`Les extra-trees se trompent ${percentOf(error, 0)} du temps, la forêt aléatoire ${percentOf(other, 0)}, avec ${times} fois moins de coupes comparées`, `The extra-trees are wrong ${percentOf(error, 0)} of the time, the random forest ${percentOf(other, 0)}, with ${times} times fewer cuts compared`);
    if (leaves > 0.4 * n) return tr(`${head}. Mais ${Math.round(leaves)} feuilles par arbre pour ${n} clients : presque une par client. Les arbres collent au bruit ; une feuille minimale plus grande les raccourcit.`, `${head}. But ${Math.round(leaves)} leaves per tree for ${n} clients: almost one per client. The trees stick to the noise; a larger minimum leaf makes them shorter.`);
    if (error <= other + 0.015) return tr(`${head} : autant d’erreur pour bien moins de calcul, les coupes tirées au hasard se compensent dans la moyenne.`, `${head}: as much error for far less work, the cuts drawn at random average out.`);
    return tr(`${head} : le hasard coûte un peu d’exactitude à chaque arbre, que la moyenne ne rattrape pas tout à fait.`, `${head}: chance costs each tree a little accuracy, which the average does not quite make up.`);
  }
  const head = tr(`La forêt aléatoire se trompe ${percentOf(error, 0)} du temps, les extra-trees ${percentOf(other, 0)}`, `The random forest is wrong ${percentOf(error, 0)} of the time, the extra-trees ${percentOf(other, 0)}`);
  return tr(`${head}. Elle compare ${times} fois plus de coupes : à chaque nœud, toutes celles de la variable tirée.`, `${head}. It compares ${times} times more cuts: at each node, all those of the drawn feature.`);
}

/** What two columns of pure chance do to the extra-trees, by the number of features drawn at each node. */
export function noiseTreesReading({ noise, tries, error, clean }: { noise: boolean; tries: number; error: number; clean: number }): string {
  if (!noise) return tr(`Sans colonne de hasard, les extra-trees se trompent ${percentOf(error, 0)} du temps. Ajoutez-en deux pour voir ce que devient une coupe tirée au hasard sur une colonne qui ne dit rien.`, `Without a column of chance, the extra-trees are wrong ${percentOf(error, 0)} of the time. Add two to see what a cut drawn at random becomes on a column that says nothing.`);
  const head = tr(`Avec deux colonnes de hasard, l’erreur passe de ${percentOf(clean, 0)} à ${percentOf(error, 0)}`, `With two columns of chance, the error goes from ${percentOf(clean, 0)} to ${percentOf(error, 0)}`);
  if (error <= clean + 0.015) return tr(`${head} : à peine un changement. Chaque nœud a pu choisir parmi assez de coupes pour éviter le hasard.`, `${head}: hardly a change. Each node could choose among enough cuts to avoid chance.`);
  return tries === 1
    ? tr(`${head}. Une seule variable tirée à chaque nœud : une fois sur deux, la coupe est tirée sur du hasard, sans autre choix. Tirer plus de variables laisse écarter les pires coupes.`, `${head}. A single feature drawn at each node: one time in two, the cut is drawn on chance, with no other choice. Drawing more features lets the worst cuts be set aside.`)
    : tr(`${head}. Plusieurs variables tirées aident à écarter les pires coupes, mais les colonnes de hasard prennent encore une place.`, `${head}. Several features drawn help set aside the worst cuts, but the columns of chance still take up room.`);
}

/** What the score of a point says: how many cuts isolate it, against a point of average difficulty. */
export function isolationReading({ score, meanPath, average, trees }: { score: number; meanPath: number; average: number; trees: number }): string {
  const head = tr(`Il faut en moyenne ${num(meanPath, 1)} coupes pour l’isoler, contre ${num(average, 1)} pour un point moyen : score ${num(score, 2)}`, `It takes ${num(meanPath, 1)} cuts on average to isolate it, against ${num(average, 1)} for an average point: score ${num(score, 2)}`);
  const few = trees < 5 ? tr(` Avec ${trees === 1 ? "un seul arbre" : `${trees} arbres`}, ce chiffre bouge encore beaucoup d’un tirage à l’autre.`, ` With ${trees === 1 ? "a single tree" : `${trees} trees`}, this figure still moves a lot from one draw to the next.`) : "";
  if (score >= 0.6) return tr(`${head} : quelques coupes au hasard suffisent, c’est ce qui fait une anomalie.${few}`, `${head}: a few random cuts are enough, which is what makes an anomaly.${few}`);
  if (score <= 0.45) return tr(`${head} : il est au cœur du nuage, entouré de points qui ressemblent au sien, et il faut beaucoup de coupes pour l’en séparer.${few}`, `${head}: it is in the middle of the cloud, surrounded by points like itself, and it takes many cuts to separate it.${few}`);
  return tr(`${head} : ni isolé ni enfoui, un point à peu près comme les autres.${few}`, `${head}: neither isolated nor buried, a point about like the others.${few}`);
}

/** What an alert catches: the share of alerts that are right, the share of anomalies found, against the anomalies there are. */
export function alertsReading({ alerts, precision, recall, planted }: { alerts: number; precision: number; recall: number; planted: number }): string {
  if (alerts === 0) return tr(`Aucune alerte : les ${planted} anomalies passent toutes inaperçues.`, `No alert: all ${planted} anomalies go unnoticed.`);
  const head = tr(`${alerts} alertes pour ${planted} vraies anomalies : ${percentOf(precision, 0)} sont justes, ${percentOf(recall, 0)} des anomalies sont retrouvées`, `${alerts} alerts for ${planted} real anomalies: ${percentOf(precision, 0)} are right, ${percentOf(recall, 0)} of the anomalies are found`);
  if (precision >= 0.8 && recall >= 0.9) return tr(`${head}. Le seuil colle au nombre d’anomalies : presque rien de raté, presque rien de faux.`, `${head}. The threshold fits the number of anomalies: hardly anything missed, hardly anything false.`);
  if (precision < 0.5) return tr(`${head}. Les anomalies sont bien dans la liste, mais noyées : seule une alerte sur ${Math.round(1 / Math.max(precision, 0.01))} est juste.`, `${head}. The anomalies are in the list, but drowned: only one alert in ${Math.round(1 / Math.max(precision, 0.01))} is right.`);
  if (recall < 0.6) return tr(`${head}. Le seuil est trop haut : la moitié des anomalies passe sans alerte.`, `${head}. The threshold is too high: half of the anomalies go by without an alert.`);
  return tr(`${head}. Ni trop, ni trop peu : monter le seuil écarte de fausses alertes, le baisser retrouve plus d’anomalies.`, `${head}. Neither too many nor too few: raising the threshold drops false alerts, lowering it finds more anomalies.`);
}

/** What a score by distance or by local factor finds, on one world, at one k. */
export function lofReading({ method, world, k, hits, planted }: { method: "distance" | "lof"; world: "round" | "densities" | "group"; k: number; hits: number; planted: number }): string {
  const found = tr(`${hits} sur ${planted} parmi les scores les plus hauts`, `${hits} out of ${planted} among the highest scores`);
  if (hits >= 0.8 * planted) {
    if (method === "lof" && world === "densities") return tr(`${found} : chaque point est jugé contre ses voisins, pas contre tout le monde, et le nuage clairsemé n’accuse plus personne.`, `${found}: each point is judged against its neighbours, not against everyone, and the loose cloud no longer accuses anyone.`);
    if (method === "distance" && world === "densities") return tr(`${found}, étonnamment : avec un k aussi petit, la distance voit encore les anomalies. Montez k pour la voir perdre pied.`, `${found}, surprisingly: with a k that small, the distance still sees the anomalies. Raise k to watch it lose its footing.`);
    return method === "distance"
      ? tr(`${found} : ici tous les points ont la même densité, une distance suffit. Le facteur local sert quand les densités diffèrent.`, `${found}: here all the points have the same density, a distance is enough. The local factor is for when the densities differ.`)
      : tr(`${found} : le facteur local retrouve les anomalies, à peu près comme la distance quand les densités sont les mêmes partout.`, `${found}: the local factor finds the anomalies, about as well as the distance when the densities are the same everywhere.`);
  }
  if (world === "densities" && method === "distance") return tr(`Seulement ${found} : les bords du nuage clairsemé sont plus loin de leurs voisins que les anomalies voisines du nuage serré, qui ne sont qu’à quelques écarts de lui. Une distance ne sait pas que ce nuage est naturellement clairsemé.`, `Only ${found}: the edges of the loose cloud are farther from their neighbours than the anomalies near the tight cloud, which are only a few spreads away from it. A distance does not know that this cloud is naturally loose.`);
  if (world === "group" && k < 7) return tr(`Seulement ${found} : avec k = ${k}, une anomalie du petit groupe de 6 a ses voisins parmi les autres, qui lui ressemblent. Il faut que k dépasse la taille du groupe.`, `Only ${found}: with k = ${k}, an anomaly of the small group of 6 has its neighbours among the others, which are like itself. k has to exceed the size of the group.`);
  return tr(`Seulement ${found}. Essayez un autre k, ou l’autre score.`, `Only ${found}. Try another k, or the other score.`);
}

/** What changes with k: the AUC of the two scores, side by side. */
export function kReading({ world, k, lofAuc, distanceAuc }: { world: "round" | "densities" | "group"; k: number; lofAuc: number; distanceAuc: number }): string {
  const head = tr(`À k = ${k}, AUC ${num(lofAuc, 2)} pour le facteur local, ${num(distanceAuc, 2)} pour la distance`, `At k = ${k}, AUC ${num(lofAuc, 2)} for the local factor, ${num(distanceAuc, 2)} for the distance`);
  if (world === "densities" && distanceAuc < lofAuc - 0.05) return tr(`${head}. Plus k grandit, plus la distance compare chaque point à un large voisinage, où le nuage clairsemé fait des distances longues : le facteur, lui, divise par la densité des voisins.`, `${head}. The larger k, the more the distance compares each point with a wide neighbourhood, where the loose cloud makes long distances: the factor divides by the density of the neighbours.`);
  if (world === "group" && k < 7 && lofAuc < 0.9) return tr(`${head}. k est inférieur à la taille du petit groupe d’anomalies : elles se jugent entre elles.`, `${head}. k is below the size of the small group of anomalies: they judge one another.`);
  if (lofAuc < 0.9) return tr(`${head}. À ce k, le classement n’est pas encore stable : essayez plus de voisins.`, `${head}. At this k, the ranking is not yet stable: try more neighbours.`);
  return tr(`${head}. Au-delà d’un k assez grand, le classement change peu.`, `${head}. Beyond a large enough k, the ranking changes little.`);
}

export function alertReading({ caught, missed, accuracy, baseline }: { caught: number; missed: number; accuracy: number; baseline: number }): string {
  const events = caught + missed;
  if (events === 0) return tr("Aucune récession dans ces données : il n’y a rien à détecter.", "No recession in this data: there is nothing to detect.");
  if (caught === 0) return tr(`À ce seuil, aucune des ${events} récessions n’est détectée.`, `At this threshold, none of the ${events} recessions is detected.`);
  const found = tr(`${several(caught, "récession détectée", "récessions détectées")} sur ${events}`, `${plural(caught, "recession", "recessions")} detected out of ${events}`);
  if (accuracy < baseline - 1e-9) return tr(`${found}, au prix de moins de bonnes réponses qu’en n’alertant jamais.`, `${found}, at the cost of fewer correct answers than never alerting.`);
  if (accuracy <= baseline + 1e-9) return tr(`${found}, pour pas plus de bonnes réponses qu’en n’alertant jamais.`, `${found}, for no more correct answers than never alerting.`);
  return tr(`${found}, et plus de bonnes réponses qu’en n’alertant jamais.`, `${found}, and more correct answers than never alerting.`);
}

export function penaltyReading(lambda: number, test: number, zeros: number, count: number, grid: { lambda: number; test: number }[]): string {
  if (zeros === count) return tr("Tous les coefficients sont nuls : la courbe est devenue plate.", "All the coefficients are zero: the curve has gone flat.");
  const top = grid.reduce((a, b) => (b.test < a.test ? b : a));
  if (test <= top.test * 1.1) return tr("Près du meilleur λ sur ces points de test. En pratique, on le choisit par validation croisée.", "Close to the best λ on these test points. In practice, you pick it by cross-validation.");
  return lambda < top.lambda
    ? tr("Trop peu de pénalité : sur les points de test, un λ plus fort ferait mieux.", "Too little penalty: on the test points, a larger λ would do better.")
    : tr("Trop de pénalité : la courbe est trop rigide, un λ plus faible ferait mieux sur le test.", "Too much penalty: the curve is too stiff, a smaller λ would do better on the test set.");
}

export function cutReading(gain: number, best: number): string {
  if (gain <= 1e-9) return tr("Cette coupe ne sépare rien : les deux côtés se ressemblent.", "This split separates nothing: both sides look alike.");
  if (gain > best + 1e-9) return tr("Mieux que la meilleure coupe autorisée : un des côtés a moins d’observations que le minimum par feuille.", "Better than the best allowed split: one side has fewer observations than the minimum per leaf.");
  if (gain >= best - 1e-9) return tr("C’est la meilleure coupe possible sur ces données.", "This is the best possible split on this data.");
  return tr(`Cette coupe obtient ${Math.round((gain / best) * 100)} % du gain de la meilleure.`, `This split gets ${Math.round((gain / best) * 100)}% of the best one’s gain.`);
}

export function treeReading(training: number, testing: number, leaves: number): string {
  if (leaves <= 1) return tr("Aucune question posée : l’arbre répond la même chose à tout le monde.", "No question asked: the tree gives everyone the same answer.");
  const gap = testing - training;
  const points = tr(`${num(Math.abs(gap) * 100, 1)} points d’erreur en plus sur du neuf`, `${num(Math.abs(gap) * 100, 1)} more points of error on new data`);
  if (gap > 0.1) return tr(`${points} : l’arbre a appris le bruit.`, `${points}: the tree learned the noise.`);
  if (gap > 0.03) return tr(`${points} que sur l’entraînement.`, `${points} than on training.`);
  if (gap < -0.03) return tr("Moins d’erreurs sur du neuf que sur l’entraînement : un effet du hasard des données.", "Fewer errors on new data than on training: a chance effect of the data.");
  return tr("Presque autant d’erreurs sur du neuf que sur l’entraînement.", "Almost as many errors on new data as on training.");
}

export function forestReading(size: number, test: number, alone: number): string {
  if (size === 1) return tr("Un seul arbre : rien n’est encore moyenné.", "A single tree: nothing is averaged yet.");
  const gain = alone - test;
  if (gain > 0.005) return tr(`La forêt fait ${num(gain * 100, 1)} points d’erreur de moins qu’un arbre seul en moyenne.`, `The forest makes ${num(gain * 100, 1)} fewer points of error than a single tree on average.`);
  if (gain < -0.005) return tr("La forêt fait pour l’instant moins bien qu’un arbre seul en moyenne.", "For now, the forest does worse than a single tree on average.");
  return tr("La forêt ne fait pas mieux qu’un arbre seul en moyenne.", "The forest does no better than a single tree on average.");
}

export function walkReading(taken: number, b: number, eta: number): string {
  if (Math.abs(b - TARGET) < 0.01) return tr("Presque arrivé : la pente est quasi nulle, les pas deviennent minuscules.", "Almost there: the slope is nearly zero, the steps are getting tiny.");
  const slope = 2 * (b - TARGET);
  const ahead = tr(`${num(Math.abs(eta * slope), 2)} vers la ${slope < 0 ? "droite" : "gauche"}`, `${num(Math.abs(eta * slope), 2)} to the ${slope < 0 ? "right" : "left"}`);
  return taken === 0
    ? tr(`Au départ, la pente vaut ${num(slope, 2)} : le premier pas avancera de ${ahead}.`, `At the start, the slope is ${num(slope, 2)}: the first step will move ${ahead}.`)
    : tr(`La pente vaut ${num(slope, 2)} : le prochain pas avance de ${ahead}.`, `The slope is ${num(slope, 2)}: the next step moves ${ahead}.`);
}

export function parabolaReading(b: number, factor: number): string {
  if (Math.abs(factor) > 1 + 1e-9) return tr("Pas trop grand : chaque saut retombe de plus en plus loin du minimum.", "Step too large: each jump lands farther and farther from the minimum.");
  if (Math.abs(factor) >= 1 - 1e-9) return tr("Le pas saute d’un côté à l’autre sans jamais se rapprocher.", "The step jumps from one side to the other without ever getting closer.");
  if (Math.abs(b - TARGET) < 0.01) return tr("Arrivé : b est à moins de 0,01 du minimum.", "Arrived: b is within 0.01 of the minimum.");
  return factor < 0
    ? tr("En approche, en sautant de part et d’autre du minimum.", "Getting closer, jumping back and forth across the minimum.")
    : tr("En approche, toujours du même côté du minimum.", "Getting closer, always on the same side of the minimum.");
}

export function planeReading(eta: number, ceiling: number, distance: number, start: number): string {
  if (eta > ceiling) return tr("Le pas dépasse le plafond 1/λmax : la direction raide diverge.", "The step exceeds the 1/λmax ceiling: the steep direction diverges.");
  if (start < 1e-12) return tr("Vous partez de la solution.", "You start at the solution.");
  const left = distance / start;
  if (left <= 0.001) return tr("Arrivé : mille fois plus près de la solution qu’au départ.", "Arrived: a thousand times closer to the solution than at the start.");
  return tr(`Encore en route : il reste ${num(left * 100, left < 0.1 ? 1 : 0)} % de la distance de départ.`, `Still on the way: ${num(left * 100, left < 0.1 ? 1 : 0)}% of the starting distance is left.`);
}

export function batchReading(epochs: number, batch: number, gap: number, fullGap: number): string {
  if (epochs === 0) return tr("Pas encore une époque entière : appuyez sur Lecture.", "Not a full epoch yet: press Play.");
  if (batch >= 400) return tr("Avec les 400 observations à chaque pas, c’est la descente complète.", "With all 400 observations at every step, this is full gradient descent.");
  if (!Number.isFinite(gap) || gap >= 1e6) return tr("La descente explose : le pas est trop grand.", "The descent blows up: the step is too large.");
  const after = tr(`Après ${several(epochs, "époque", "époques")},`, `After ${plural(epochs, "epoch", "epochs")},`);
  if (gap < fullGap * 0.9) return tr(`${after} les paquets sont plus près du minimum que la descente sur les 400.`, `${after} the mini-batches are closer to the minimum than descent on all 400.`);
  if (gap > fullGap * 1.1) return tr(`${after} les paquets sont plus loin du minimum que la descente sur les 400.`, `${after} the mini-batches are farther from the minimum than descent on all 400.`);
  return tr(`${after} paquets ou 400 observations, on est à peu près à la même distance du minimum.`, `${after} with mini-batches or with all 400 observations, you end up about the same distance from the minimum.`);
}

export function networkReading(epoch: number, train: number[], valid: number[]): string {
  if (!Number.isFinite(valid[epoch])) return tr("L’entraînement a explosé : réduisez le pas.", "Training blew up: reduce the step.");
  if (epoch === 0) return tr("Poids de départ : le réseau n’a encore rien appris.", "Starting weights: the network has learned nothing yet.");
  const best = valid.reduce((m, v, i) => (v < valid[m] ? i : m), 0);
  if (valid[epoch] <= valid[best] * 1.1) return tr("Proche de la meilleure perte de validation de cet entraînement.", "Close to the best validation loss of this training run.");
  if (epoch < best) return tr(`Encore en apprentissage : la meilleure validation vient plus tard, à l’époque ${best}.`, `Still learning: the best validation comes later, at epoch ${best}.`);
  return tr(
    `La validation était meilleure à l’époque ${best} : ${train[epoch] < train[best] ? "le réseau apprend maintenant le bruit." : "l’entraînement est instable."}`,
    `Validation was better at epoch ${best}: ${train[epoch] < train[best] ? "the network is now learning the noise." : "training is unstable."}`,
  );
}

export function seedsReading(errors: number[], together: number): string {
  const averaged = together < Math.min(...errors) - 1e-9 ? tr("fait mieux que le meilleur d’entre eux", "does better than the best of them")
    : together < average(errors) - 1e-9 ? tr("fait mieux qu’un réseau en moyenne", "does better than a network on average") : tr("ne fait pas mieux qu’un réseau en moyenne", "does no better than a network on average");
  return tr(
    `Selon la graine, un réseau se trompe entre ${percent(Math.min(...errors))} et ${percent(Math.max(...errors))} ; la moyenne des dix ${averaged}.`,
    `Depending on the seed, a network is wrong between ${percent(Math.min(...errors))} and ${percent(Math.max(...errors))} of the time; the average of the ten ${averaged}.`,
  );
}

export function angleReading(share: number, first: number, second: number): string {
  if (share >= first - 0.001) return tr("Vous êtes sur PC1 : aucune direction ne porte davantage de variance.", "You are on PC1: no direction carries more variance.");
  if (share <= second + 0.001) return tr("C’est la direction qui en porte le moins : celle de PC2.", "This is the direction that carries the least: PC2’s.");
  return tr(`Cette direction porte ${num((share / first) * 100, 0)} % de ce que porte PC1.`, `This direction carries ${num((share / first) * 100, 0)}% of what PC1 carries.`);
}

export function componentsReading(kept: number, error: number, typical: number, borrowed: boolean): string {
  if (kept === 0) return tr("Aucune composante : chaque mois est reconstruit par la moyenne seule.", "No component: each month is rebuilt from the average alone.");
  const components = tr(several(kept, "composante", "composantes"), plural(kept, "component", "components"));
  const start = borrowed ? tr(`Avec les poids appris avant et ${components}`, `With the weights learned before and ${components}`) : tr(`Avec ${components}`, `With ${components}`);
  return tr(
    `${start}, il reste ${num(error, 1)} pb d’erreur moyenne par mois, pour un écart-type typique de ${num(typical, 1)} pb.`,
    `${start}, ${num(error, 1)} bp of average error per month is left, against a typical standard deviation of ${num(typical, 1)} bp.`,
  );
}

export function returnReading(turbulent: number): string {
  if (turbulent > 0.55) return tr("Pris seul, ce rendement vient plus probablement du régime agité.", "Taken alone, this return more likely comes from the turbulent regime.");
  if (turbulent < 0.45) return tr("Pris seul, ce rendement vient plus probablement du régime calme.", "Taken alone, this return more likely comes from the calm regime.");
  return tr("Pris seul, ce rendement ne permet pas de trancher entre les deux régimes.", "Taken alone, this return can’t tell the two regimes apart.");
}

export function spellReading(filtered: number, smoothed: number | null): string {
  const named = filtered > 0.5 ? tr("l’agitation", "turbulence") : tr("le calme", "calm");
  const disagrees = smoothed !== null && smoothed > 0.5 !== filtered > 0.5;
  return tr(
    `À la fin de ce mois, ${named} est le régime le plus probable${disagrees ? " ; avec la suite connue, c’est l’inverse" : ""}.`,
    `At the end of this month, ${named} is the most likely regime${disagrees ? "; with the following months known, it’s the other way round" : ""}.`,
  );
}

export function sharpeReading(live: number, always: number): string {
  const how = live > always + 0.005 ? tr("fait mieux que", "does better than") : live < always - 0.005 ? tr("fait moins bien que", "does worse than") : tr("fait jeu égal avec", "does about as well as");
  return tr(`Suivie en temps réel, la stratégie ${how} « toujours investi » sur ce tirage.`, `Followed in real time, the strategy ${how} “always invested” on this draw.`);
}

export function industryReading(start: number | null, wcss: number, top: number, within: number, between: number): string {
  if (start === null) {
    return within > between
      ? tr("Dans un même groupe, les industries bougent plus ensemble qu’entre groupes différents.", "Within a group, industries move together more than across different groups.")
      : tr("Les industries d’un même groupe ne bougent pas plus ensemble que les autres.", "Industries in the same group don’t move together any more than the others.");
  }
  const above = (wcss / top - 1) * 100;
  if (above <= 1e-4) return tr(`Le lancement ${start} arrive aussi bas que le meilleur de 100 départs.`, `Run ${start} ends as low as the best of 100 starts.`);
  return tr(
    `Le lancement ${start} s’arrête ${above < 0.1 ? "à peine" : `${num(above, 1)} %`} au-dessus du meilleur de 100 départs.`,
    `Run ${start} stops ${above < 0.1 ? "barely" : `${num(above, 1)}%`} above the best of 100 starts.`,
  );
}

/** The AUC read as the course does: the share of defaulter / good-client pairs that the scores rank the right way. */
export function rankingReading(area: number): string {
  if (area < 0.5 - 1e-9) return tr("Sous 0,5 : le classement est à l’envers, pire que le hasard.", "Below 0.5: the ranking is upside down, worse than chance.");
  if (area < 0.55) return tr("Près de 0,5 : ce classement ne vaut guère mieux qu’un tirage au sort.", "Close to 0.5: this ranking is hardly better than a coin toss.");
  const pairs = tr(`Un défaut reçoit un score plus élevé qu’un bon client dans ${percent(area)} des paires.`, `A defaulter gets a higher score than a good client in ${percent(area)} of pairs.`);
  return area >= 0.97 ? tr(`${pairs} Un chiffre aussi proche de 1 doit éveiller le soupçon.`, `${pairs} A figure this close to 1 should raise suspicion.`) : pairs;
}

/** Where a chosen threshold stands against the cheapest one, and the one the costs imply. */
export function thresholdCostReading({ threshold, rule, cost, cheapest }: { threshold: number; rule: number; cost: number; cheapest: number }): string {
  if (cost <= cheapest * 1.0005) return tr("C’est le seuil le moins coûteux sur ces clients.", "This is the cheapest threshold on these clients.");
  if (cost <= cheapest * 1.05) return tr("À moins de 5 % du coût minimal : ce seuil se défend.", "Within 5% of the minimum cost: this threshold holds up.");
  return threshold > rule
    ? tr("Bien au-dessus du coût minimal : le seuil est trop haut, trop de défauts sont manqués.", "Well above the minimum cost: the threshold is too high, too many defaults are missed.")
    : tr("Bien au-dessus du coût minimal : le seuil est trop bas, trop de bons clients sont refusés.", "Well above the minimum cost: the threshold is too low, too many good clients are turned down.");
}

/** Which of precision and recall holds the F1 down at this threshold. */
export function f1Reading({ precision, recall, flagged }: { precision: number; recall: number; flagged: number }): string {
  if (flagged === 0) return tr("Personne n’est refusé à ce seuil : le rappel est nul, et le F1 avec lui.", "Nobody is turned down at this threshold: recall is zero, and so is the F1.");
  if (recall - precision > 0.25) return tr("Beaucoup de défauts sont détectés, au prix de nombreux refus à tort : le F1 reste tiré vers la précision, la plus faible.", "Many defaults are caught, at the cost of many wrongful refusals: the F1 stays pulled toward precision, the weaker of the two.");
  if (precision - recall > 0.25) return tr("Les refus sont souvent justifiés, mais beaucoup de défauts passent : le F1 reste tiré vers le rappel, le plus faible.", "Refusals are often justified, but many defaults slip through: the F1 stays pulled toward recall, the weaker of the two.");
  return tr("Précision et rappel sont du même ordre : le F1 est proche des deux.", "Precision and recall are of the same order: the F1 is close to both.");
}

/** Precision as a count anyone can picture. */
export function flaggedReading(precision: number, flagged: number): string {
  if (flagged === 0) return tr("Aucun client n’est refusé à ce seuil : la précision n’est pas définie.", "No client is turned down at this threshold: precision is not defined.");
  const out = Math.round(precision * 100);
  if (out === 0) return tr("Sur 100 clients refusés, moins d’un fait réellement défaut.", "Out of 100 clients turned down, fewer than one actually defaults.");
  return tr(`Sur 100 clients refusés, environ ${out} ${out > 1 ? "font" : "fait"} réellement défaut.`, `Out of 100 clients turned down, about ${out} actually ${out === 1 ? "defaults" : "default"}.`);
}

/** The autoencoder's rebuilding error beside PCA's, on the same points. */
export function bottleneckReading(network: number, reference: number): string {
  if (network < reference * 0.9) return tr("L’autoencodeur reconstruit nettement mieux que la PCA : il suit la courbure des points.", "The autoencoder rebuilds clearly better than PCA: it follows the curvature of the points.");
  if (network <= reference * 1.2) return tr("Autoencodeur et PCA font jeu égal : ici, une droite fait aussi bien.", "The autoencoder and PCA are on par: here, a straight line does just as well.");
  return tr("L’autoencodeur reconstruit moins bien que la PCA : il n’a pas assez appris, ou pas la bonne chose.", "The autoencoder rebuilds worse than PCA: it hasn’t learned enough, or not the right thing.");
}

/** The yield-curve comparison: what the autoencoders gain on the training months, and what is left on new ones. */
export function rateReading(reference: { train: number; test: number }, seeds: { train: number; test: number }[]): string {
  if (seeds.every((s) => s.test < reference.test)) return tr("L’autoencodeur fait mieux sur de nouveaux mois : il capte quelque chose que la PCA manque.", "The autoencoder does better on new months: it captures something that PCA misses.");
  if (seeds.every((s) => s.train < reference.train && s.test > reference.test)) {
    return tr("Meilleur sur l’entraînement, moins bon sur de nouveaux mois : la courbe bouge presque linéairement, la PCA suffit.", "Better on training, worse on new months: the curve moves almost linearly, so PCA is enough.");
  }
  return tr("Le classement dépend du point de départ du réseau : l’autoencodeur ne bat pas nettement la PCA.", "The ranking depends on the network’s starting point: the autoencoder doesn’t clearly beat PCA.");
}

/** Gradient boosting after `count` trees, against the best that recipe reaches on new points. */
export function boostReading({ count, best, error, lowest }: { count: number; best: number; error: number; lowest: number }): string {
  if (count === 0) return tr("Sans aucun arbre, le modèle répond la moyenne partout.", "With no tree at all, the model answers the average everywhere.");
  if (error <= lowest * 1.15) return tr("Proche du meilleur que cette recette atteint sur de nouveaux points.", "Close to the best this recipe reaches on new points.");
  if (count < best) return tr("Trop peu d’arbres : il reste de la structure dans les restes.", "Too few trees: there is still structure left in the residuals.");
  return tr("Trop d’arbres : le modèle apprend maintenant le bruit.", "Too many trees: the model is now learning the noise.");
}

/** What a loss does to the curve of a gradient boosting model, with and without wild points. */
export function lossReading({ loss, wild, distance, clean }: { loss: "squared" | "absolute" | "huber"; wild: boolean; distance: number; clean: number }): string {
  if (!wild) return tr("Sans points aberrants, les trois pertes tombent près de la vraie courbe : la perte ne change presque rien tant que les écarts restent petits.", "Without wild points, all three losses end near the true curve: the loss changes little while the gaps stay small.");
  if (loss === "squared") return tr(`La perte au carré apprend les points aberrants comme les autres, et plus fort : un écart de 3 tire trois fois plus qu’un écart de 1. Distance ${num(distance, 2)}, contre ${num(clean, 2)} sans eux.`, `The squared loss learns the wild points like the others, and harder: a gap of 3 pulls three times as much as a gap of 1. Distance ${num(distance, 2)}, against ${num(clean, 2)} without them.`);
  if (loss === "absolute") return tr(`La perte absolue donne le même tirage à tout écart, petit ou grand, et ses feuilles valent des médianes : les points aberrants ne déplacent presque rien. Distance ${num(distance, 2)}.`, `The absolute loss gives every gap the same pull, small or large, and its leaves are medians: the wild points hardly move anything. Distance ${num(distance, 2)}.`);
  return tr(`La perte de Huber est un carré près de la courbe et une droite loin : elle borne le tirage des points aberrants à δ, sans l’annuler. Distance ${num(distance, 2)}, entre le carré et l’absolue.`, `The Huber loss is a square near the curve and a line far from it: it caps the pull of wild points at δ without cancelling it. Distance ${num(distance, 2)}, between the square and the absolute.`);
}

/** Where a number of trees stands against the best one for a step. */
export function shrinkReading({ eta, trees, best, error, lowest }: { eta: number; trees: number; best: number; error: number; lowest: number }): string {
  if (trees === 0) return tr("Sans aucun arbre, le modèle répond la moyenne partout.", "With no tree at all, the model answers the average everywhere.");
  if (error <= lowest * 1.05) return tr(`Au meilleur point : avec un pas de ${num(eta, 2)}, il faut environ ${best} arbres, et chaque arbre en plus n’apporte plus que du bruit.`, `At the best point: with a step of ${num(eta, 2)}, about ${best} trees are needed, and each tree more brings only noise.`);
  if (trees < best) return tr(`Il manque des arbres : avec un pas de ${num(eta, 2)}, le meilleur point est vers ${best}. Un pas plus petit fait moins de chemin par arbre.`, `Trees are missing: with a step of ${num(eta, 2)}, the best point is around ${best}. A smaller step covers less ground per tree.`);
  return tr(`Au-delà du meilleur point (${best} arbres) : le modèle apprend maintenant le bruit.`, `Past the best point (${best} trees): the model is now learning the noise.`);
}

/** What waiting a number of trees for the validation set to improve costs, against stopping at the best point. */
export function stopReading({ patience, kept, best, test, lowest }: { patience: number; kept: number; best: number; test: number; lowest: number }): string {
  if (patience === 0) return tr(`Sans arrêt anticipé, l’entraînement va jusqu’au bout, ${kept} arbres, bien au-delà du meilleur point de validation (${best}).`, `With no early stopping, training goes all the way, ${kept} trees, well past the best validation point (${best}).`);
  if (test <= lowest * 1.05) return tr(`Arrêté à ${kept} arbres, près du meilleur point de validation (${best}) : l’erreur sur de nouveaux points est presque la plus basse que ce pas atteigne.`, `Stopped at ${kept} trees, close to the best validation point (${best}): the error on new points is almost the lowest this step reaches.`);
  return tr(`Arrêté à ${kept} arbres : attendre ${patience} arbres sans progrès, c’est en garder ${patience} de trop après le meilleur point de validation (${best}).`, `Stopped at ${kept} trees: waiting ${patience} trees without progress means keeping ${patience} too many past the best validation point (${best}).`);
}

/** What a kernel machine does on a shape: the error on new points, in words. */
export function shapeReading({ kernel, shape, error, train, support, points }: { kernel: "linear" | "poly" | "rbf"; shape: "xor" | "moons" | "ring"; error: number; train: number; support: number; points: number }): string {
  const sv = support > 0.7 * points;
  if (error <= 0.03) return kernel === "rbf"
    ? tr("Le noyau gaussien suit la forme : la frontière fait le tour de ce qu’il faut, et peu de points suffisent à la porter.", "The Gaussian kernel follows the shape: the boundary goes around what it must, and few points are enough to carry it.")
    : tr("Ce noyau sait écrire la forme : la frontière est une courbe, pas une droite.", "This kernel can write the shape: the boundary is a curve, not a straight line.");
  if (kernel === "linear" && shape !== "moons") return tr(`Une droite ne peut pas séparer cette forme : ${sv ? "presque tous les points sont des vecteurs de support, signe que la machine ne s’appuie sur rien de net" : "la machine s’en tient à la meilleure droite"}.`, `A straight line cannot separate this shape: ${sv ? "nearly all the points are support vectors, a sign that the machine rests on nothing clear" : "the machine settles for the best line"}.`);
  if (train < 0.4 * error) return tr("Bien plus juste sur l’entraînement que sur de nouveaux points : la frontière colle aux points vus, bruit compris.", "Far more accurate on training than on new points: the boundary hugs the points seen, noise included.");
  return tr("Le bruit des points fixe un plancher : aucun noyau ne le passe. Comparez plutôt l’écart avec la droite.", "The noise of the points sets a floor: no kernel gets past it. Compare instead the gap with the straight line.");
}

/** What the similarity of two points says about the kernel. */
export function similarityReading({ kernel, near, far }: { kernel: "linear" | "poly" | "rbf"; near: number; far: number }): string {
  if (kernel === "rbf") return tr(`Ici la ressemblance ne dépend que de la distance : ${num(near, 2)} près du coin, ${num(far, 2)} loin du coin, la même.`, `Here similarity depends only on distance: ${num(near, 2)} near the corner, ${num(far, 2)} far from the corner, the same.`);
  return tr(`La ressemblance dépend aussi de l’endroit : ${num(near, 2)} près du coin, ${num(far, 2)} loin du coin, pour la même distance. Les points loin de l’origine se ressemblent plus.`, `Similarity depends on where the points are too: ${num(near, 2)} near the corner, ${num(far, 2)} far from the corner, for the same distance. Points far from the origin look more alike.`);
}

/** Where a pair (C, gamma) stands against the best of the grid, on validation and on new points. */
export function gridReading({ valid, test, chosenTest, bestTest, isChosen }: { valid: number; test: number; chosenTest: number; bestTest: number; isChosen: boolean }): string {
  if (isChosen) return tr(`Le couple que la validation retient : ${percentOf(valid, 0)} d’erreur de validation, ${percentOf(test, 1)} sur de nouveaux points. La validation compte peu de points : plusieurs couples y font aussi bien.`, `The pair that validation keeps: ${percentOf(valid, 0)} validation error, ${percentOf(test, 1)} on new points. Validation has few points: several pairs do as well on it.`);
  if (test > bestTest * 1.5) return tr(`Loin du meilleur de la grille sur de nouveaux points (${percentOf(bestTest, 1)}). Le couple retenu par la validation fait ${percentOf(chosenTest, 1)}.`, `Far from the best of the grid on new points (${percentOf(bestTest, 1)}). The pair kept by validation makes ${percentOf(chosenTest, 1)}.`);
  return tr(`Proche du meilleur de la grille (${percentOf(bestTest, 1)} sur de nouveaux points) : sur cette zone, les couples se valent presque.`, `Close to the best of the grid (${percentOf(bestTest, 1)} on new points): in this area, the pairs are nearly equal.`);
}

/** What the band says, after `seen` points: how sure the process is on a point seen, in the gap and past the data. */
export function uncertaintyReading({ seen, atSeen, inGap, beyond, prior }: { seen: number; atSeen: number; inGap: number; beyond: number; prior: number }): string {
  if (seen === 0) return tr(`Aucun point vu : l’incertitude est la même partout, celle du prior (${num(prior, 2)}), et la courbe moyenne reste à zéro.`, `No point seen: the uncertainty is the same everywhere, the prior’s (${num(prior, 2)}), and the mean curve stays at zero.`);
  if (beyond < 0.8 * prior) return tr(`Sur un point vu, l’incertitude tombe à ${num(atSeen, 2)} ; dans le trou, ${num(inGap, 2)} ; au-delà des points, ${num(beyond, 2)}, encore sous celle du prior (${num(prior, 2)}) : la portée est longue, l’influence des points aussi.`, `On a point seen, the uncertainty falls to ${num(atSeen, 2)}; in the gap, ${num(inGap, 2)}; past the points, ${num(beyond, 2)}, still under the prior’s (${num(prior, 2)}): the reach is long, and so is the influence of the points.`);
  return tr(`Sur un point vu, l’incertitude tombe à ${num(atSeen, 2)} ; dans le trou elle remonte à ${num(inGap, 2)} ; au-delà des points elle revient à ${num(beyond, 2)}, presque celle du prior (${num(prior, 2)}).`, `On a point seen, the uncertainty falls to ${num(atSeen, 2)}; in the gap it rises to ${num(inGap, 2)}; past the points it is back to ${num(beyond, 2)}, nearly the prior’s (${num(prior, 2)}).`);
}

/** What the three settings of a Gaussian process (reach, amplitude, noise) have done to the curve and its band. */
export function processReading({ length, amplitude, noise, rmse, coverage }: { length: number; amplitude: number; noise: number; rmse: number; coverage: number }): string {
  if (noise <= 0.05 && coverage < 0.85) return tr(`Le bruit supposé (${num(noise, 2)}) est trop petit : le modèle croit chaque point exact, et sa bande ne contient que ${percentOf(coverage, 0)} des nouveaux points.`, `The noise assumed (${num(noise, 2)}) is too small: the model believes each point exact, and its band holds only ${percentOf(coverage, 0)} of new points.`);
  if (rmse > 0.3) {
    if (length < 0.5) return tr(`La portée (${num(length, 1)}) est trop courte : entre deux points la courbe retombe à sa moyenne, à ${num(rmse, 2)} de la vraie courbe.`, `The reach (${num(length, 1)}) is too short: between two points the curve falls back to its mean, ${num(rmse, 2)} from the true curve.`);
    if (length > 2) return tr(`La portée (${num(length, 1)}) est trop longue : la courbe est trop lisse pour suivre les creux, à ${num(rmse, 2)} de la vraie courbe.`, `The reach (${num(length, 1)}) is too long: the curve is too smooth to follow the dips, ${num(rmse, 2)} from the true curve.`);
    if (amplitude < 0.5) return tr(`L’amplitude (${num(amplitude, 1)}) est trop faible : la courbe est tirée vers zéro, à ${num(rmse, 2)} de la vraie courbe.`, `The amplitude (${num(amplitude, 1)}) is too weak: the curve is pulled towards zero, ${num(rmse, 2)} from the true curve.`);
  }
  if (coverage < 0.85) return tr(`La bande est trop étroite : ${percentOf(coverage, 0)} seulement des nouveaux points y tombent.`, `The band is too narrow: only ${percentOf(coverage, 0)} of new points fall in it.`);
  return tr(`La courbe suit la vraie à ${num(rmse, 2)} près, et la bande de 95 % contient ${percentOf(coverage, 0)} des nouveaux points : la courbe et son incertitude tiennent ensemble.`, `The curve follows the true one to within ${num(rmse, 2)}, and the 95% band holds ${percentOf(coverage, 0)} of new points: the curve and its uncertainty hold together.`);
}

/** Where a pair (reach, noise) stands on the evidence, which needs no validation point. */
export function evidenceReading({ evidence, best, coverage, rmse, isChosen }: { evidence: number; best: number; coverage: number; rmse: number; isChosen: boolean }): string {
  if (isChosen) return tr(`Le couple de plus forte vraisemblance, trouvé sans aucun point de validation : ${num(rmse, 2)} de la vraie courbe, et ${percentOf(coverage, 0)} des nouveaux points dans la bande.`, `The pair with the highest evidence, found without any validation point: ${num(rmse, 2)} from the true curve, and ${percentOf(coverage, 0)} of new points inside the band.`);
  if (coverage < 0.85) return tr(`La bande est trop étroite : ${percentOf(coverage, 0)} seulement des nouveaux points y tombent. La vraisemblance (${num(evidence, 1)}) le disait déjà, sans point de validation.`, `The band is too narrow: only ${percentOf(coverage, 0)} of new points fall in it. The evidence (${num(evidence, 1)}) already said so, without any validation point.`);
  if (evidence >= best - 3) return tr(`Presque aussi vraisemblable que le meilleur couple (${num(evidence, 1)} contre ${num(best, 1)}) : les deux se valent.`, `Almost as likely as the best pair (${num(evidence, 1)} against ${num(best, 1)}): the two are worth the same.`);
  return tr(`Bien moins vraisemblable que le meilleur couple (${num(evidence, 1)} contre ${num(best, 1)}).`, `Far less likely than the best pair (${num(evidence, 1)} against ${num(best, 1)}).`);
}

/** What the graph of neighbours looks like: in pieces, in as many as the groups, or linked across them. */
export function linksReading({ neighbours, pieces, groups, cross }: { neighbours: number; pieces: number; groups: number; cross: number }): string {
  if (pieces > groups) return tr(`Avec ${neighbours} voisins, le graphe se défait en ${pieces} morceaux, pour ${groups} groupes : des îlots de points sont coupés des leurs.`, `With ${neighbours} neighbours, the graph falls apart into ${pieces} pieces for ${groups} groups: islands of points are cut off from their own.`);
  if (pieces === groups) return tr(`Avec ${neighbours} voisins, le graphe forme exactement ${groups} morceaux, un par groupe : aucun lien ne passe d’un groupe à l’autre.`, `With ${neighbours} neighbours, the graph forms exactly ${groups} pieces, one per group: no link passes from one group to another.`);
  if (cross >= 0.015) return tr(`${percentOf(cross, 1)} du poids relie deux groupes : avec ${neighbours} voisins, ces ponts commencent à mêler les groupes.`, `${percentOf(cross, 1)} of the weight joins two groups: with ${neighbours} neighbours, these bridges start to mingle the groups.`);
  return tr(`Un seul morceau, mais ${percentOf(cross, 1)} seulement du poids relie deux groupes : la coupe se lira dans les valeurs propres.`, `A single piece, but only ${percentOf(cross, 1)} of the weight joins two groups: the cut will show in the eigenvalues.`);
}

/** What the smallest eigenvalues of the Laplacian say of the number of groups. */
export function spectrumReading({ near, groups, suggested }: { near: number; groups: number; suggested: number }): string {
  const zeros = near === 1 ? tr("Une seule valeur propre est presque nulle", "A single eigenvalue is almost null") : tr(`${near} valeurs propres sont presque nulles`, `${near} eigenvalues are almost null`);
  if (near === groups && suggested === groups) return tr(`${zeros}, et le plus grand saut vient juste après : ${groups} groupes, comme il y en a.`, `${zeros}, and the largest jump comes just after: ${groups} groups, as there are.`);
  if (near === groups) return tr(`${zeros} : autant que de groupes (${groups}). Le plus grand saut, lui, tombe plus loin, après les ${suggested} premières : il ne suffit pas à compter.`, `${zeros}: as many as there are groups (${groups}). The largest jump, though, falls further, after the first ${suggested}: it is not enough to count.`);
  return tr(`${zeros}, pour ${groups} groupes : des groupes minces et allongés ont aussi de petites valeurs propres, le saut est un indice, pas une règle. Le nombre de groupes se choisit.`, `${zeros}, for ${groups} groups: thin, long groups have small eigenvalues too, the jump is a hint, not a rule. The number of groups is for you to choose.`);
}

/** Spectral clustering beside k-means on the same points. */
export function partitionReading({ right, plain, neighbours, pieces, groups, asked }: { right: number; plain: number; neighbours: number; pieces: number; groups: number; asked: number }): string {
  if (asked !== groups) return tr(`On demande ${asked} groupes pour ${groups} réels : ${percentOf(right, 0)} des points seulement sont bien regroupés, quelle que soit la méthode.`, `Asking for ${asked} groups for ${groups} real ones: only ${percentOf(right, 0)} of the points are rightly grouped, whatever the method.`);
  if (right >= 0.95 && plain >= 0.95) return tr(`Les deux retrouvent presque tout (${percentOf(right, 0)} et ${percentOf(plain, 0)}) : les groupes sont des boules, k-means suffit, et coûte bien moins.`, `Both find nearly everything (${percentOf(right, 0)} and ${percentOf(plain, 0)}): the groups are balls, k-means is enough, and costs far less.`);
  if (right >= 0.95) return tr(`Le graphe retrouve ${percentOf(right, 0)} des points, k-means ${percentOf(plain, 0)} : la distance au centre coupe la forme en deux, le chemin de voisin en voisin la suit.`, `The graph finds ${percentOf(right, 0)} of the points, k-means ${percentOf(plain, 0)}: the distance to a centre cuts the shape in two, the path from neighbour to neighbour follows it.`);
  if (pieces > groups) return tr(`${percentOf(right, 0)} seulement : avec ${neighbours} voisins le graphe se défait en ${pieces} morceaux, et k-means ne sépare plus que des îlots.`, `Only ${percentOf(right, 0)}: with ${neighbours} neighbours the graph falls apart into ${pieces} pieces, and k-means only separates islands.`);
  return tr(`${percentOf(right, 0)} seulement (k-means : ${percentOf(plain, 0)}) : avec ${neighbours} voisins, des liens traversent d’un groupe à l’autre et la coupe ne les distingue plus.`, `Only ${percentOf(right, 0)} (k-means: ${percentOf(plain, 0)}): with ${neighbours} neighbours, links cross from one group to the other and the cut no longer tells them apart.`);
}

/** What the components found are worth, read against the parts the images are made of. */
export function partsReading({ r, parts, readable, recovered, rounds }: { r: number; parts: number; readable: number; recovered: number; rounds: number }): string {
  if (rounds === 0) return tr("Aucune mise à jour encore : les composantes sont des taches au hasard.", "No update yet: the components are random blotches.");
  if (readable >= 0.9) return tr(`Chaque composante est une barre, lue proprement : les ${parts} parties sont retrouvées.`, `Each component is a bar, read cleanly: the ${parts} parts are found.`);
  if (r < parts) return tr(`${r === 1 ? "Une seule composante" : `${r} composantes`} pour ${parts} parties : chacune doit en mêler plusieurs, ${percentOf(recovered, 0)} des parties seulement sont lues proprement.`, `${r === 1 ? "A single component" : `${r} components`} for ${parts} parts: each has to mix several, only ${percentOf(recovered, 0)} of the parts are read cleanly.`);
  if (r > parts) return tr(`${percentOf(readable, 0)} des composantes seulement sont une barre : avec ${r} pour ${parts} parties, certaines en doublent une ou n’en prennent qu’un morceau.`, `Only ${percentOf(readable, 0)} of the components are a bar: with ${r} for ${parts} parts, some copy one or take only a fragment of it.`);
  return tr(`Après ${rounds} mises à jour, ${percentOf(readable, 0)} des composantes sont une barre lisible : le calcul n’a pas fini de les resserrer.`, `After ${rounds} updates, ${percentOf(readable, 0)} of the components are a readable bar: the computation has not finished tightening them.`);
}

/** NMF beside PCA on the same images, with the same number of components. */
export function versusReading({ nmfError, pcaError, negative, nmfReadable, pcaReadable }: { nmfError: number; pcaError: number; negative: number; nmfReadable: number; pcaReadable: number }): string {
  const pcaBetter = pcaError < nmfError - 1e-4;
  const gap = pcaBetter ? tr(`PCA reconstruit un peu mieux (${num(pcaError, 3)} contre ${num(nmfError, 3)}), c’est son rôle`, `PCA rebuilds a little better (${num(pcaError, 3)} against ${num(nmfError, 3)}), as is its job`) : tr(`Les deux reconstruisent aussi bien (${num(nmfError, 3)})`, `Both rebuild as well (${num(nmfError, 3)})`);
  if (pcaReadable < 0.5 && nmfReadable >= 0.5) return tr(`${gap}, mais ${percentOf(negative, 0)} du poids de ses composantes est négatif et aucune n’est une partie : seules celles de NMF se lisent (${percentOf(nmfReadable, 0)}).`, `${gap}, but ${percentOf(negative, 0)} of the weight of its components is negative and none is a part: only those of NMF can be read (${percentOf(nmfReadable, 0)}).`);
  return tr(`${gap} ; ${percentOf(negative, 0)} du poids des composantes de PCA est négatif, et ${percentOf(nmfReadable, 0)} de celles de NMF se lisent comme une partie.`, `${gap}; ${percentOf(negative, 0)} of the weight of the PCA components is negative, and ${percentOf(nmfReadable, 0)} of those of NMF read as a part.`);
}

/** The error of NMF at `r` components, against the one at r − 1 and at the most components looked at. */
export function rankReading({ r, error, before, last, readable }: { r: number; error: number; before: number | null; last: number; readable: number }): string {
  if (before === null) return tr(`Une composante : l’erreur est de ${num(error, 3)}, tout reste à expliquer.`, `One component: the error is ${num(error, 3)}, everything is left to explain.`);
  const drop = before - error;
  if (drop > 0.05) return tr(`Passer à ${r} composantes fait chuter l’erreur de ${num(before, 3)} à ${num(error, 3)} : il reste de vraies parties à trouver.`, `Going to ${r} components makes the error fall from ${num(before, 3)} to ${num(error, 3)}: real parts are left to find.`);
  if (error - last < 0.01 && readable >= 0.9) return tr(`L’erreur (${num(error, 3)}) est déjà presque à son plus bas (${num(last, 3)}) et chaque composante est lisible : c’est le bon nombre.`, `The error (${num(error, 3)}) is already nearly at its lowest (${num(last, 3)}) and each component is readable: this is the right number.`);
  return tr(`L’erreur ne baisse presque plus (${num(before, 3)} puis ${num(error, 3)}) et seules ${percentOf(readable, 0)} des composantes sont lisibles : les suivantes se partagent les mêmes parties.`, `The error hardly goes down any more (${num(before, 3)} then ${num(error, 3)}) and only ${percentOf(readable, 0)} of the components are readable: the next ones share the same parts.`);
}

/** AdaBoost after `count` stumps. */
export function adaReading({ count, train }: { count: number; train: number }): string {
  if (count === 0) return tr("Aucune souche encore : tous les points pèsent autant.", "No stump yet: all the points weigh the same.");
  if (count === 1) return tr("Une seule souche coupe d’un trait : bien trop simple pour un disque.", "A single stump splits in one straight cut: far too simple for a disk.");
  if (train === 0) return tr("Plus aucune erreur d’entraînement : seul le score sur de nouveaux points dit si le vote est bon.", "No training error left: only the score on new points says whether the vote is any good.");
  return tr("Chaque souche s’occupe surtout des points que les précédentes rataient.", "Each stump mostly takes care of the points the previous ones missed.");
}

/** What XGBoost's lambda and gamma bring, against the same trees without them. */
export function retouchReading({ lambda, gamma, error, untouched }: { lambda: number; gamma: number; error: number; untouched: number }): string {
  if (lambda === 0 && gamma === 0) return tr("Aucune retouche : ces arbres profonds apprennent aussi le bruit.", "No adjustment: these deep trees learn the noise too.");
  if (error < untouched * 0.85) return tr("La retouche paie : le modèle apprend moins de bruit.", "The adjustment pays off: the model learns less noise.");
  if (error > untouched * 1.15) return tr("Trop sévère : des coupes utiles sont refusées elles aussi.", "Too harsh: useful splits are rejected too.");
  return tr("Peu d’effet : le modèle apprend encore à peu près la même chose.", "Little effect: the model still learns about the same thing.");
}

/** The vote of the k nearest borrowers around one new client. */
export function neighbourReading({ share, k }: { share: number; k: number }): string {
  if (k === 1) return tr("Un seul voisin décide : une exception suffit à renverser la réponse.", "A single neighbor decides: one exception is enough to flip the answer.");
  if (share === 0.5) return tr("Autant de voisins de chaque côté : avec un k pair, le vote peut finir à égalité.", "As many neighbors on each side: with an even k, the vote can end in a tie.");
  return share > 0.5
    ? tr("La majorité des voisins ont fait défaut : le modèle classe ce client « défaut ».", "Most of the neighbors defaulted: the model classes this client as “default”.")
    : tr("La majorité des voisins ont remboursé : le modèle classe ce client « sans défaut ».", "Most of the neighbors repaid: the model classes this client as “no default”.");
}

/** A number of neighbours against the one cross-validation picks. */
export function chooseReading({ k, best, error, reference }: { k: number; best: number; error: number; reference: number }): string {
  if (error <= reference * 1.12) return tr("Proche de ce que fait le k choisi par validation : ni trop nerveux, ni trop lissé.", "Close to what the k chosen by validation does: neither too jumpy nor too smooth.");
  return k < best
    ? tr("k trop petit : le modèle recopie le bruit de quelques voisins.", "k too small: the model copies the noise of a few neighbors.")
    : tr("k trop grand : le vote se rapproche de la classe majoritaire.", "k too large: the vote drifts toward the majority class.");
}

/** What columns of pure chance do to the idea of a neighbour. */
export function dimensionReading({ extra, near }: { extra: number; near: number }): string {
  if (extra === 0) return tr("Deux colonnes, toutes deux utiles : les voisins sont vraiment proches.", "Two columns, both useful: the neighbors really are close.");
  return near < 0.5
    ? tr("Les voisins s’éloignent : « proche » veut dire de moins en moins.", "The neighbors drift away: “close” means less and less.")
    : tr("Le plus proche voisin est presque aussi loin qu’un client quelconque : le vote ne dit plus grand-chose.", "The nearest neighbor is almost as far as any random client: the vote no longer says much.");
}

/** What the words of a headline add up to. */
export function wordsReading({ words, p }: { words: number; p: number }): string {
  if (Number.isNaN(p)) return tr("Deux comptages nuls opposés : les deux classes sont exclues, le modèle ne peut plus rien dire.", "Two opposite zero counts: both classes are ruled out, the model can’t say anything anymore.");
  if (p === 0 || p === 1) return tr("Un comptage nul : la réponse devient certaine, quoi que disent les autres mots.", "A zero count: the answer becomes certain, whatever the other words say.");
  if (words === 0) return tr("Aucun mot lu : il ne reste que l’a priori, la part de mauvaises nouvelles à l’entraînement.", "No word read: only the prior is left, the share of bad news in training.");
  return p > 0.5 ? tr("Les mots font pencher vers la mauvaise nouvelle.", "The words tip it toward bad news.") : tr("Les mots font pencher vers la bonne nouvelle.", "The words tip it toward good news.");
}

/** Which class explains a client's two measurements better. */
export function bellsReading({ p }: { p: number }): string {
  if (p > 0.4 && p < 0.6) return tr("Les deux classes expliquent presque aussi bien ce client : il est près de la frontière.", "Both classes explain this client almost equally well: it is close to the boundary.");
  return p > 0.5
    ? tr("Une fois les deux mesures pesées, le défaut est l’explication la plus probable.", "Once both measurements are weighed, default is the most likely explanation.")
    : tr("Une fois les deux mesures pesées, le remboursement est l’explication la plus probable.", "Once both measurements are weighed, repayment is the most likely explanation.");
}

/** How sure of itself repeating one clue makes the model. */
export function repeatReading({ columns, gap }: { columns: number; gap: number }): string {
  if (columns === 1) return tr("Un seul ratio : les probabilités annoncées tiennent parole.", "A single ratio: the stated probabilities keep their word.");
  return gap < 0.1
    ? tr("Le même indice compté plusieurs fois : le modèle devient trop sûr de lui.", "The same clue counted several times: the model becomes overconfident.")
    : tr("Il annonce des quasi-certitudes que les faits ne confirment pas.", "It announces near-certainties that the facts don’t confirm.");
}

/** What one more client did to the widest empty strip. */
export function marginReading({ own, wrong }: { own: boolean; wrong: boolean }): string {
  if (wrong) return tr("Votre client est tombé chez l’autre classe : plus aucune bande vide ne sépare les deux groupes sans erreur.", "Your client landed among the other class: no empty strip separates the two groups without error anymore.");
  return own
    ? tr("Votre client touche la bande : il devient un vecteur de support, et la droite se déplace pour lui.", "Your client touches the strip: it becomes a support vector, and the line moves for it.")
    : tr("Votre client est loin de la bande : la droite ne bouge pas. On pourrait le retirer sans rien changer.", "Your client is far from the strip: the line doesn’t move. You could remove it and nothing would change.");
}

/** How many clients the strip leans on. */
export function softReading({ supports, n }: { supports: number; n: number }): string {
  return supports > n / 2
    ? tr("Marge large : la frontière s’appuie sur la plupart des clients, aucun ne pèse beaucoup.", "Wide margin: the boundary rests on most of the clients, none of them weighs much.")
    : tr("Marge étroite : une minorité de clients, près de la frontière, la décide à elle seule.", "Narrow margin: a minority of clients, close to the boundary, decide it on their own.");
}

/** What a kernel makes of a disk of defaulters. */
export function kernelReading({ kind, train, test }: { kind: "linear" | "poly" | "rbf"; train: number; test: number }): string {
  if (kind === "linear") return tr("Aucune droite ne peut entourer une zone : la machine renonce à la trouver.", "No straight line can enclose an area: the machine gives up on finding it.");
  if (train > 0.3 && test > 0.3) return tr("Noyau trop large : tous les clients se ressemblent, la frontière ne sait plus se courber.", "Kernel too wide: all the clients look alike, the boundary can no longer bend.");
  if (test - train > 0.08) return tr("La frontière suit chaque client d’entraînement : excellente chez eux, bien moins ailleurs.", "The boundary follows every training client: excellent on them, much less so elsewhere.");
  return tr("Le noyau courbe la frontière autour de la zone des défauts, sans qu’on écrive une seule colonne de plus.", "The kernel bends the boundary around the area of defaults, without writing a single extra column.");
}

/** What was done to three scores, and what softmax makes of them. */
export function scoresReading({ done, top }: { done: "none" | "shift" | "double"; top: number }): string {
  if (done === "shift") return tr("Le même nombre ajouté à chaque score ne change rien : seuls les écarts comptent.", "The same number added to every score changes nothing: only the gaps matter.");
  if (done === "double") return tr("Doubler les scores double les écarts : le modèle devient plus tranché, sans changer de favori.", "Doubling the scores doubles the gaps: the model becomes more decisive, without changing its favorite.");
  if (top > 0.9) return tr("Un écart de quelques points suffit : une classe écrase les autres.", "A gap of a few points is enough: one class crushes the others.");
  return top < 0.45
    ? tr("Les trois scores se tiennent : le modèle hésite.", "The three scores are close: the model hesitates.")
    : tr("La classe au plus grand score l’emporte, sans effacer les autres.", "The class with the highest score wins, without wiping out the others.");
}

/** Where the training stands, and how sure it is of one client. */
export function learnReading({ steps, top }: { steps: number; top: number }): string {
  if (steps === 0) return tr("Avant tout apprentissage, chaque classe reçoit un tiers.", "Before any learning, each class gets a third.");
  return top < 0.55
    ? tr("Ce client est entre plusieurs classes : aucune ne se détache.", "This client sits between several classes: none stands out.")
    : tr("Le modèle penche nettement vers une classe pour ce client.", "The model leans clearly toward one class for this client.");
}

/** What three separate yes-or-no answers add up to. */
export function restReading({ sum }: { sum: number }): string {
  if (sum < 0.9) return tr("Les trois réponses laissent un trou : aucun des modèles ne réclame vraiment ce client.", "The three answers leave a gap: none of the models really claims this client.");
  return sum > 1.1
    ? tr("Les trois réponses dépassent 100 % : les modèles se disputent ce client.", "The three answers add up to more than 100%: the models fight over this client.")
    : tr("Ici les trois réponses tiennent à peu près ensemble, mais rien ne le garantit.", "Here the three answers roughly hold together, but nothing guarantees it.");
}

/** Where the merging of the closest groups stands; `next` is null once everything is merged. */
export function mergeReading({ done, groups, last, next }: { done: number; groups: number; last: number; next: number | null }): string {
  if (done === 0) return tr("Au départ, chaque point forme son propre groupe.", "At the start, each point forms its own group.");
  if (next === null) return tr("Tout est réuni : l’arbre est complet.", "Everything is merged: the tree is complete.");
  return next > 2 * last
    ? tr("La prochaine fusion coûte bien plus cher : s’arrêter ici donne des groupes nets.", "The next merge costs a lot more: stopping here gives clean groups.")
    : tr(`${groups} groupes ; à chaque pas, les deux groupes les plus proches se réunissent.`, `${groups} groups; at each step, the two closest groups merge.`);
}

/** What a linkage makes of a shape of cloud. */
export function linkReading({ linkage, found }: { linkage: "single" | "complete" | "average" | "ward"; found: number }): string {
  if (found >= 0.95) return tr("Ce lien retrouve la forme des groupes.", "This linkage recovers the shape of the groups.");
  return linkage === "single"
    ? tr("Le lien simple s’accroche de proche en proche : quelques points suffisent à tout relier.", "Single linkage chains from point to point: a few points are enough to connect everything.")
    : tr("Ce lien préfère des groupes compacts : il coupe ceux-ci au mauvais endroit.", "This linkage prefers compact groups: it cuts these ones in the wrong place.");
}

/** What cutting the tree of the stocks gives, beside the four sectors it never saw. */
export function stockReading({ groups, stocks, sectors }: { groups: number; stocks: number; sectors: boolean }): string {
  if (groups === stocks) return tr("Aucun titre n’est encore réuni à un autre.", "No stock is merged with another yet.");
  if (groups === 1) return tr("Un seul groupe : à cette hauteur, l’arbre ne sépare plus rien.", "A single group: at this height, the tree no longer separates anything.");
  if (sectors) return tr("Les groupes sont exactement les quatre secteurs, que l’arbre n’a jamais vus.", "The groups are exactly the four sectors, which the tree has never seen.");
  return groups > 4
    ? tr("Coupe basse : des secteurs restent en morceaux.", "Cut too low: some sectors stay in pieces.")
    : tr("Coupe haute : des secteurs différents se retrouvent ensemble.", "Cut too high: different sectors end up together.");
}

/** Why a point is of its kind, from the number of points in its circle. */
export function kindReading({ kind, near, min }: { kind: "core" | "border" | "noise"; near: number; min: number }): string {
  const count = near > 1
    ? tr(`${near} points dans son cercle, lui compris`, `${near} points in its circle, itself included`)
    : tr("Il est seul dans son cercle", "It is alone in its circle");
  if (kind === "core") return tr(`${count} : au moins ${min}, il est au cœur d’un groupe.`, `${count}: at least ${min}, so it is at the core of a group.`);
  return kind === "border"
    ? tr(`${count} : trop peu pour être au cœur, mais un point au cœur est à sa portée, il est au bord.`, `${count}: too few to be a core point, but a core point is within reach, so it is a border point.`)
    : tr(`${count} : trop peu pour être au cœur, et aucun point au cœur à sa portée, c’est du bruit.`, `${count}: too few to be a core point, and no core point within reach, so it is noise.`);
}

/** Where the spreading of the groups stands. */
export function spreadReading({ done, total, groups }: { done: number; total: number; groups: number }): string {
  if (done === 0) return tr("Rien n’est encore rattaché : on cherche un premier point au cœur.", "Nothing is attached yet: looking for a first core point.");
  if (done < total) return tr("Le groupe s’étend de proche en proche, d’un point au cœur à ses voisins.", "The group spreads step by step, from a core point to its neighbors.");
  return tr(`La propagation est finie : ${groups} groupe${groups > 1 ? "s" : ""}, le reste est du bruit.`, `The spreading is done: ${plural(groups, "group", "groups")}, the rest is noise.`);
}

/** What one radius makes of a shape; `uneven` when its groups differ in density. */
export function radiusReading({ found, groups, truth, uneven }: { found: number; groups: number; truth: number; uneven: boolean }): string {
  if (found >= 0.95) return tr("Ce rayon retrouve la forme des groupes.", "This radius recovers the shape of the groups.");
  if (uneven) return tr("Aucun rayon ne convient à la fois aux groupes serrés et au groupe lâche.", "No single radius suits both the tight groups and the loose one.");
  return groups < truth
    ? tr("Rayon trop long : les groupes se soudent.", "Radius too large: the groups fuse together.")
    : tr("Rayon trop court : les groupes se brisent ou passent pour du bruit.", "Radius too small: the groups break apart or pass for noise.");
}

/** What the width of a point's bell says of its surroundings, beside the typical width. */
export function bellReading({ sigma, typical, perplexity }: { sigma: number; typical: number; perplexity: number }): string {
  const place = sigma < 0.8 * typical
    ? tr("Zone serrée : une cloche étroite suffit", "Crowded area: a narrow bell is enough")
    : sigma > 1.25 * typical
      ? tr("Zone vide : sa cloche doit s’élargir", "Empty area: its bell has to widen")
      : tr("Zone ordinaire : une cloche de largeur courante suffit", "Ordinary area: a bell of typical width is enough");
  return tr(`${place} pour lui trouver environ ${perplexity} voisins qui comptent.`, `${place} to find about ${perplexity} neighbors that count.`);
}

/** Where the unfolding of a map stands; `early` is the last iteration of the exaggeration. */
export function unfoldReading({ step, last, early }: { step: number; last: number; early: number }): string {
  if (step === 0) return tr("Au départ, la carte n’est qu’un tas de points placés au hasard.", "At the start, the map is just a heap of randomly placed points.");
  if (step <= early) return tr("Exagération : les attirances sont gonflées, les voisins se rassemblent en paquets serrés.", "Exaggeration: the attractions are inflated, neighbors gather into tight clumps.");
  return step < last
    ? tr("L’exagération est levée : la carte se détend et chaque groupe s’étale.", "The exaggeration is lifted: the map relaxes and each group spreads out.")
    : tr("La carte a fini de bouger.", "The map has stopped moving.");
}

/** What the maps of a shape show; `order` is how well t-SNE kept the distances between the groups. */
export function mapReading({ shape, order }: { shape: "ten" | "ball" | "chain"; order: number | null }): string {
  if (shape === "ten") return tr("Dix groupes ne tiennent pas sur deux axes : la PCA en superpose, t-SNE les écarte.", "Ten groups don’t fit on two axes: PCA stacks some on top of each other, t-SNE pulls them apart.");
  if (shape === "ball") return tr("La PCA écrase la boule sur la sphère ; t-SNE, qui ne regarde que les voisins, la sort de là.", "PCA flattens the ball onto the sphere; t-SNE, which only looks at neighbors, gets it out of there.");
  return order !== null && order >= 0.95
    ? tr("t-SNE a gardé l’ordre de la chaîne, mais la PCA le donnait déjà.", "t-SNE kept the order of the chain, but PCA already gave it.")
    : tr("Ces groupes sont alignés : la PCA le montre, t-SNE a perdu leur ordre.", "These groups are lined up: PCA shows it, t-SNE lost their order.");
}

/** Whether the graph of the neighbours holds together. */
export function graphReading({ pieces }: { pieces: number }): string {
  return pieces > 1
    ? tr(`Le graphe tombe en ${pieces} morceaux : rien ne dira à la carte où les placer les uns par rapport aux autres.`, `The graph falls into ${pieces} pieces: nothing will tell the map where to place them relative to one another.`)
    : tr("Le graphe tient d’un seul tenant : chaque point est relié, de proche en proche, à tous les autres.", "The graph holds together in one piece: every point is connected, step by step, to all the others.");
}

/** Where the layout of a map stands. */
export function layoutReading({ epoch, last }: { epoch: number; last: number }): string {
  if (epoch === 0) return tr("Au départ, les positions sont déjà tirées du graphe lui-même, pas du hasard.", "At the start, the positions are already drawn from the graph itself, not from chance.");
  if (epoch < 0.8 * last) return tr("Les liens tirent leurs deux extrémités ; des points pris au hasard sont repoussés.", "Links pull their two ends together; randomly chosen points are pushed away.");
  return epoch < last
    ? tr("Le pas devient très petit : les voisins finissent de se ranger.", "The step becomes very small: the neighbors finish settling into place.")
    : tr("La carte a fini de bouger : le pas est tombé à zéro.", "The map has stopped moving: the step has dropped to zero.");
}

/** What the UMAP map of a shape is worth beside that of t-SNE; `order` is how well UMAP kept the distances between the groups. */
export function duelReading({ shape, kept, order }: { shape: "ten" | "ball" | "chain"; kept: { umap: number; tsne: number }; order: number | null }): string {
  if (shape === "ball") return tr("La boule sort de sa sphère sur les deux cartes : toutes deux ne regardent que les voisins.", "The ball comes out of its sphere on both maps: both only look at neighbors.");
  if (shape === "chain") {
    if (order !== null && order >= 0.85) return tr("Avec ce voisinage, UMAP range les cinq groupes à peu près dans leur ordre.", "With this neighborhood, UMAP lines the five groups up roughly in their order.");
    return order !== null && order >= 0.5
      ? tr("UMAP ne retrouve qu’en partie l’ordre de la chaîne.", "UMAP only partly recovers the order of the chain.")
      : tr("UMAP a perdu l’ordre de la chaîne. Essayez de lui faire voir plus loin.", "UMAP lost the order of the chain. Try making it look farther.");
  }
  return kept.tsne - kept.umap > 0.02
    ? tr("Sur ces dix groupes, t-SNE garde ici plus de voisins qu’UMAP : aucune carte ne gagne à tous les coups.", "On these ten groups, t-SNE keeps more neighbors than UMAP here: neither map wins every time.")
    : tr("Sur ces dix groupes, les deux cartes gardent à peu près autant de voisins.", "On these ten groups, both maps keep about as many neighbors.");
}

/** Where the corrections of a perceptron stand: `step` of `total` made, `left` observations still wrong. */
export function correctionReading({ step, total, left }: { step: number; total: number; left: number }): string {
  if (step === 0) return tr("Au départ, tous les poids sont nuls : il n’y a encore aucune droite, et chaque observation compte comme une erreur.", "At the start, all the weights are zero: there is no line yet, and every observation counts as an error.");
  if (step === total) return tr("Plus aucune erreur : le perceptron s’arrête là, sur la première droite qui sépare.", "No error left: the perceptron stops there, on the first line that separates.");
  return tr(
    `Le point fautif vient d’être ajouté aux poids : la droite tourne en sa faveur. Il reste ${left} ${left > 1 ? "erreurs" : "erreur"}.`,
    `The misclassified point has just been added to the weights: the line turns in its favor. ${plural(left, "error", "errors")} left.`,
  );
}

/** The corrections a corridor asked for, beside the most Novikoff allows. */
export function corridorReading({ corrections, ceiling }: { corrections: number; ceiling: number }): string {
  return tr(
    `${corrections} corrections, sous le plafond de ${ceiling}. Plus le couloir est étroit, plus ce plafond monte.`,
    `${plural(corrections, "correction", "corrections")}, under the ceiling of ${ceiling}. The narrower the corridor, the higher this ceiling goes.`,
  );
}

/** What the line of the moment is worth on mingled classes, beside the best one met. */
export function mingleReading({ errors, best }: { errors: number; best: number }): string {
  return errors > best + 2
    ? tr("La dernière correction a fait grimper les erreurs : la droite du moment ne vaut pas la meilleure déjà rencontrée.", "The last correction made the errors climb: the current line is not worth the best one met so far.")
    : tr("La droite du moment est proche de la meilleure déjà rencontrée, sans garantie qu’elle le reste.", "The current line is close to the best one met so far, with no guarantee it stays that way.");
}

/** What the function of a neuron does with the sum it received. */
export function computeReading({ g, z, a }: { g: "identity" | "sigmoid" | "relu"; z: number; a: number }): string {
  if (g === "identity") return tr("Sans fonction, le neurone rend la somme telle quelle : c’est une régression linéaire.", "With no function, the neuron returns the sum as it is: this is a linear regression.");
  if (g === "sigmoid") return tr(`La sigmoïde ramène la somme entre 0 et 1 : pour cette entrée, le neurone répond ${num(a, 2)}.`, `The sigmoid squeezes the sum between 0 and 1: for this input, the neuron answers ${num(a, 2)}.`);
  return z > 0
    ? tr("La somme est positive : la ReLU la laisse passer telle quelle.", "The sum is positive: the ReLU lets it through as it is.")
    : tr("La somme n’est pas positive : la ReLU répond 0, le neurone est éteint pour cette entrée.", "The sum is not positive: the ReLU answers 0, the neuron is off for this input.");
}

/** The slope of the loss along the sum, for one observation whose right answer is 1. */
export function slopeReading({ delta, a }: { delta: number; a: number }): string {
  const size = Math.abs(delta);
  if (size < 0.005) {
    return Math.abs(a - 1) > 0.5
      ? tr("La pente est presque nulle alors que le neurone se trompe : il n’apprendrait presque rien de cette observation.", "The slope is almost zero even though the neuron is wrong: it would learn almost nothing from this observation.")
      : tr("La pente est presque nulle : le neurone a déjà raison, il n’y a rien à corriger.", "The slope is almost zero: the neuron is already right, there is nothing to correct.");
  }
  if (size < 0.05 && Math.abs(a - 1) > 0.5) return tr("La pente est faible alors que le neurone se trompe : il se corrigera très lentement.", "The slope is small even though the neuron is wrong: it will correct itself very slowly.");
  return size > 0.5
    ? tr("La pente est forte : le prochain pas corrigera nettement la somme.", "The slope is steep: the next step will clearly correct the sum.")
    : tr("La pente est mesurée : le prochain pas corrigera la somme sans la bousculer.", "The slope is moderate: the next step will correct the sum without jolting it.");
}

/** Where a neuron that learns stands, beside the lowest loss its observations allow. */
export function trainingReading({ epoch, loss, floor, rose }: { epoch: number; loss: number; floor: number; rose: boolean }): string {
  if (epoch === 0) return tr("Avant le premier pas, les poids sont nuls : le neurone répond 0,5 partout.", "Before the first step, the weights are zero: the neuron answers 0.5 everywhere.");
  if (rose) return tr("La perte vient de remonter : le pas saute par-dessus le creux.", "The loss has just gone back up: the step jumps over the dip.");
  if (loss - floor < 0.005) return tr("La perte touche presque son minimum : c’est la solution de la régression logistique.", "The loss almost touches its minimum: this is the logistic regression solution.");
  return tr("La perte descend encore : il reste du chemin jusqu’au minimum.", "The loss is still going down: there is some way left to the minimum.");
}

/** Where a forward pass through two hidden neurons stands: `step` neurons computed, then the output. */
export function passReading({ step, hidden }: { step: number; hidden: [number, number] | number[] }): string {
  if (step === 0) return tr("Seules les deux entrées sont connues : la passe avant n’a pas commencé.", "Only the two inputs are known: the forward pass hasn’t started.");
  if (step < 3) {
    return hidden[step - 1] > 0
      ? tr(`La somme du neurone ${step} est positive : il est allumé et la transmet.`, `The sum of neuron ${step} is positive: it is on and passes it along.`)
      : tr(`La somme du neurone ${step} n’est pas positive : la ReLU le laisse éteint.`, `The sum of neuron ${step} is not positive: the ReLU leaves it off.`);
  }
  const off = hidden.filter((h) => h === 0).length;
  if (off === 2) return tr("Les deux neurones sont éteints : la sortie ne vaut que son biais.", "Both neurons are off: the output is just its bias.");
  if (off === 1) return tr("Un neurone est éteint : seul l’autre pèse sur la sortie, en plus du biais.", "One neuron is off: only the other weighs on the output, besides the bias.");
  return tr("Les deux neurones sont allumés : la sortie les additionne, chacun avec son poids.", "Both neurons are on: the output adds them up, each with its weight.");
}

/** What a threshold on the hidden plane of the corners does. */
export function hiddenReading({ errors, threshold }: { errors: number; threshold: number }): string {
  if (errors === 0) return tr("Vue après la couche cachée, une seule droite sépare les deux classes.", "Seen after the hidden layer, a single line separates the two classes.");
  return threshold < 0.6
    ? tr("La droite passe trop près de l’origine : des observations corail se retrouvent du côté bleu.", "The line passes too close to the origin: some coral observations end up on the blue side.")
    : tr("La droite passe trop loin de l’origine : des observations bleues restent en deçà.", "The line passes too far from the origin: some blue observations stay on the near side.");
}

/** What the flat pieces of a random network say about it. */
export function piecesReading({ activation, count, layers }: { activation: "relu" | "none"; count: number; layers: number }): string {
  if (activation === "none") {
    return tr(
      `Sans fonction, ${layers} ${layers > 1 ? "couches cachées ne font" : "couche cachée ne fait"} qu’une seule formule droite sur tout le plan.`,
      `With no activation function, ${plural(layers, "hidden layer", "hidden layers")} ${layers === 1 ? "makes" : "make"} up just one straight formula over the whole plane.`,
    );
  }
  return tr(
    `Le plan est découpé en ${count} morceaux : dans chacun, les mêmes neurones sont allumés et la réponse est une formule droite.`,
    `The plane is cut into ${count} pieces: in each one, the same neurons are on and the answer is a straight formula.`,
  );
}

/** What a case of the map says of the window under an edge filter. */
export function slideReading({ filter, value }: { filter: string; value: number }): string {
  if (value === 0) return tr("Les deux côtés de la fenêtre se compensent : pour ce filtre, rien à signaler ici.", "The two sides of the window cancel out: for this filter, nothing to report here.");
  const [more, less] = filter === "horizontal"
    ? [tr("en bas", "at the bottom"), tr("en haut", "at the top")]
    : [tr("à droite", "on the right"), tr("à gauche", "on the left")];
  return tr(
    `La fenêtre est plus claire ${value > 0 ? more : less} : la case est ${value > 0 ? "positive" : "négative"}.`,
    `The window is lighter ${value > 0 ? more : less}: the cell is ${value > 0 ? "positive" : "negative"}.`,
  );
}

/** What each of four filters keeps of a drawing. */
export function appliedReading(filter: "vertical" | "horizontal" | "blur" | "sharpen"): string {
  return {
    vertical: tr("Seuls les bords verticaux ressortent : en bleu quand l’image s’éclaircit vers la droite, en corail quand elle s’assombrit.", "Only the vertical edges stand out: in blue when the image gets lighter toward the right, in coral when it gets darker."),
    horizontal: tr("Seuls les bords horizontaux ressortent : en bleu quand l’image s’éclaircit vers le bas, en corail quand elle s’assombrit.", "Only the horizontal edges stand out: in blue when the image gets lighter toward the bottom, in coral when it gets darker."),
    blur: tr("Chaque case devient la moyenne de ses voisines : les contours s’estompent.", "Each cell becomes the average of its neighbors: the outlines fade."),
    sharpen: tr("Chaque case est comparée à ses voisines : les contours sont accentués.", "Each cell is compared with its neighbors: the outlines are sharpened."),
  }[filter];
}

/** Why the map of an image of 28 cases has the side it has. */
export function sizeReading({ side, stride, unread }: { side: number; stride: number; unread: number }): string {
  if (unread > 0) {
    return tr(
      `Le filtre s’arrête avant le bord : ${unread > 1 ? `les ${unread} dernières colonnes ne sont jamais lues` : "la dernière colonne n’est jamais lue"}.`,
      `The filter stops before the edge: ${unread > 1 ? `the last ${unread} columns are never read` : "the last column is never read"}.`,
    );
  }
  if (stride > 1) return tr(`Le filtre avance de ${stride} cases à la fois : la carte a environ ${stride} fois moins de cases de côté.`, `The filter moves ${stride} cells at a time: the map has about ${stride} times fewer cells on a side.`);
  if (side === 28) return tr("La carte garde la taille de l’image : la marge compense ce que le filtre ne peut pas centrer.", "The map keeps the size of the image: the padding makes up for what the filter can’t center.");
  if (side < 28) return tr(`Sans assez de marge, la carte perd ${28 - side} cases de côté.`, `Without enough padding, the map loses ${28 - side} cells on a side.`);
  return tr("La marge dépasse ce qu’il faut : la carte est plus grande que l’image, avec des bords faits surtout de zéros.", "The padding is more than needed: the map is larger than the image, with edges made mostly of zeros.");
}

/** Whether the bar drawn is the one the trained network names. */
export function chainReading({ drawn, read }: { drawn: string; read: string }): string {
  return drawn === read
    ? tr("Le réseau nomme la bonne forme : chaque filtre répond le plus là où la barre lui convient, et seul ce maximum est gardé.", "The network names the right shape: each filter responds most where the bar suits it, and only that maximum is kept.")
    : tr(`Le réseau se trompe : il répond « ${read} ».`, `The network is wrong: it answers “${read}”.`);
}

/** How far the training of the filters has gone. */
export function filtersReading({ epoch, accuracy }: { epoch: number; accuracy: number }): string {
  if (epoch === 0) return tr("Les filtres sont tirés au hasard : le réseau n’a encore rien appris.", "The filters are drawn at random: the network has learned nothing yet.");
  return accuracy < 0.97
    ? tr("Les filtres changent encore : à chaque exemple, leurs poids sont corrigés pour réduire l’erreur.", "The filters are still changing: with each example, their weights are corrected to reduce the error.")
    : tr("Les filtres sont réglés : chacun répond à sa façon aux trois formes, et leurs maxima suffisent à les distinguer.", "The filters are tuned: each responds in its own way to the three shapes, and their maxima are enough to tell them apart.");
}

/** What the square seen by one cell is, next to the image. */
export function viewReading({ view, side }: { view: number; side: number }): string {
  if (view >= side) return tr("Une case de la dernière carte voit toute l’image : elle peut réunir des indices très éloignés.", "A cell of the last map sees the whole image: it can bring together clues that are far apart.");
  return view <= 5
    ? tr("Une case ne voit qu’un petit coin de l’image : de quoi repérer un trait, pas un chiffre entier.", "A cell sees only a small corner of the image: enough to spot a stroke, not a whole digit.")
    : tr("Une case voit un morceau de l’image : assez pour assembler des traits en une partie de chiffre.", "A cell sees a piece of the image: enough to put strokes together into part of a digit.");
}

/** What the nearest row of counts says of a word. */
export function nearWordReading({ word, nearest, same }: { word: string; nearest: string; same: boolean }): string {
  return same
    ? tr(`« ${word} » et « ${nearest} », de la même famille, se disent souvent avec les mêmes mots : leurs comptes pointent dans la même direction.`, `“${word}” and “${nearest}”, from the same family, often show up with the same words: their counts point in the same direction.`)
    : tr(`Le plus proche voisin de « ${word} » est d’une autre famille : ainsi comptés, ses voisins ne suffisent pas à le situer.`, `The nearest neighbor of “${word}” is from another family: counted this way, its neighbors aren’t enough to place it.`);
}

/** How far the words have gone towards their families. */
export function passesReading({ epoch, mates, total }: { epoch: number; mates: number; total: number }): string {
  if (epoch === 0) return tr("Les vecteurs sont tirés au hasard : le voisin le plus proche d’un mot ne dit encore rien de lui.", "The vectors are drawn at random: a word’s nearest neighbor tells you nothing about it yet.");
  return mates < total
    ? tr("Les familles se forment : les mots qui attendent les mêmes voisins se rapprochent.", "The families are forming: words that expect the same neighbors move closer together.")
    : tr("Chaque mot a rejoint sa famille, sans qu’on ait jamais dit au programme quelles familles existent.", "Every word has joined its family, without the program ever being told which families exist.");
}

/** An analogy told as a step from one word to another. */
export function analogyReading({ a, b, c, found, answer }: { a: string; b: string; c: string; found: string; answer: string }): string {
  return found === answer
    ? tr(`Le pas qui va de « ${b} » à « ${a} » mène aussi de « ${c} » à « ${found} ».`, `The step that goes from “${b}” to “${a}” also leads from “${c}” to “${found}”.`)
    : tr(`Le calcul tombe sur « ${found} » au lieu de « ${answer} » : les coordonnées ne séparent pas assez ce qui distingue les mots.`, `The calculation lands on “${found}” instead of “${answer}”: the coordinates don’t separate enough of what tells the words apart.`);
}

/** What a question set by hand has made of « avocat ». */
export function senseReading({ sense, top }: { sense: string; top: string | null }): string {
  if (top === null) return tr("La question n’insiste pas : tous les mots sont regardés à parts égales, indices ou non.", "The query doesn’t insist on anything: all the words are looked at equally, clues or not.");
  return sense === "indécis"
    ? tr("Les indices tirent des deux côtés à parts presque égales : le sens reste indécis.", "The clues pull both ways in almost equal shares: the meaning stays undecided.")
    : tr(`« ${top} » pèse le plus et tire « avocat » vers le sens « ${sense} ».`, `“${top}” weighs the most and pulls “avocat” toward the sense “${sense}”.`);
}

/** An answer learnt, told with the word the question went to. */
export function replyReading({ epoch, answer, expected, looked }: { epoch: number; answer: string; expected: string; looked: string }): string {
  if (epoch === 0) return tr("Les nombres sont tirés au hasard : la question ne sait pas encore où regarder.", "The numbers are drawn at random: the query doesn’t know where to look yet.");
  return answer === expected
    ? tr(`La question a trouvé son mot : elle regarde surtout « ${looked} » et en tire la réponse.`, `The query has found its word: it looks mostly at “${looked}” and draws the answer from it.`)
    : tr(`Pas encore : la question regarde surtout « ${looked} » et répond « ${answer} », il fallait « ${expected} ».`, `Not yet: the query looks mostly at “${looked}” and answers “${answer}”; it should have been “${expected}”.`);
}

/** How open the sentence still is after the words read. */
export function followReading({ word, p }: { word: string; p: number }): string {
  return p >= 0.9
    ? tr(`La suite est presque sûre : le modèle attend « ${word} ».`, `What comes next is almost certain: the model expects “${word}”.`)
    : tr(`La suite est encore ouverte : même le mot le plus attendu, « ${word} », ne reçoit que ${Math.round(p * 100)} %.`, `What comes next is still open: even the most expected word, “${word}”, gets only ${Math.round(p * 100)}%.`);
}

/** A probability as it is read: never rounded to a certainty it does not have. */
export function chance(p: number): string {
  if (p > 0.995) return tr("plus de 99 %", "over 99%");
  if (p < 0.005) return tr("moins de 1 %", "under 1%");
  return tr(`${Math.round(p * 100)} %`, `${Math.round(p * 100)}%`);
}

/** "a 7", "an 8": the article that goes before a digit read aloud. */
const aDigit = (d: number) => (d === 8 ? `an ${d}` : `a ${d}`);

/** What the network makes of a digit; `truth` when the image comes with its answer. */
export function digitReading({ answer, p, second, truth, learning }: { answer: number; p: number; second: number; truth: number | null; learning: boolean }): string {
  if (learning) return tr("Le réseau apprend encore : sa réponse peut changer d’un instant à l’autre.", "The network is still learning: its answer can change from one moment to the next.");
  if (truth !== null) {
    return answer === truth
      ? tr(`C’est bien un ${truth} : le réseau lui donne ${chance(p)}.`, `It is indeed ${aDigit(truth)}: the network gives it ${chance(p)}.`)
      : tr(`Le réseau lit un ${answer}, mais c’est un ${truth} : il se trompe.`, `The network reads ${aDigit(answer)}, but it is ${aDigit(truth)}: it is wrong.`);
  }
  if (p >= 0.9) return tr(`Le réseau lit un ${answer} et n’hésite presque pas.`, `The network reads ${aDigit(answer)} and hardly hesitates.`);
  if (p >= 0.6) return tr(`Le réseau penche pour un ${answer}, sans écarter le ${second}.`, `The network leans toward ${aDigit(answer)}, without ruling out the ${second}.`);
  return tr(`Le réseau hésite : le ${answer} et le ${second} se disputent la réponse.`, `The network hesitates: the ${answer} and the ${second} compete for the answer.`);
}

/** What a lead in scores means once the softmax has turned scores into probabilities. */
export function leadReading({ answer, second, lead }: { answer: number; second: number; lead: number }): string {
  if (lead < 0.1) return tr(`Le ${answer} et le ${second} sont presque à égalité : leurs scores se touchent.`, `The ${answer} and the ${second} are almost tied: their scores are neck and neck.`);
  const ratio = dmath.exp(lead);
  const times = tr(
    ratio > 1000 ? "plus de 1 000" : ratio < 10 ? String(Math.round(ratio * 10) / 10).replace(".", ",") : String(Math.round(ratio)),
    ratio > 1000 ? "over 1,000" : ratio < 10 ? String(Math.round(ratio * 10) / 10) : String(Math.round(ratio)),
  );
  return tr(
    `Le ${answer} devance le ${second} de ${lead.toFixed(2).replace(".", ",")} point${lead >= 2 ? "s" : ""} de score : le softmax le rend ${times} fois plus probable.`,
    `The ${answer} leads the ${second} by ${lead.toFixed(2)} ${lead.toFixed(2) === "1.00" ? "point" : "points"} of score: the softmax makes it ${times} times more likely.`,
  );
}

/** How far the learning of the digits had gone at a moment. */
export function schoolReading({ seen, accuracy }: { seen: number; accuracy: number }): string {
  if (seen === 0) return tr("Les poids sont tirés au hasard : le réseau répond au hasard, à peu près une fois juste sur dix.", "The weights are drawn at random: the network answers at random, right about one time in ten.");
  if (accuracy < 0.9) return tr("Le réseau commence à distinguer les chiffres, mais il se trompe encore souvent.", "The network is starting to tell the digits apart, but it still gets it wrong often.");
  return tr("Le réseau nomme désormais la plupart des chiffres qu’il n’a jamais vus ; chaque nouvelle image lui apprend un peu moins.", "The network now names most of the digits it has never seen; each new image teaches it a little less.");
}

/** How far the slope of each line stands from that of the other points. */
export function lineLossReading({ squared, absolute, huber, miss }: { squared: number; absolute: number; huber: number; miss: number }): string {
  if (squared < 0.05) {
    if (Math.abs(miss) < 0.25) return tr("Le point reste dans l’alignement des autres : les trois droites disent presque la même chose.", "The point stays in line with the others: the three lines say almost the same thing.");
    return tr("Le point s’écarte des autres sans presque faire pivoter la droite au carré : plus il est près d’un bord, plus il a de prise sur la pente.", "The point moves away from the others while barely turning the squared-error line: the closer it is to an edge, the more leverage it has on the slope.");
  }
  if (huber > 0.9 * squared) return tr(`La pente au carré est à ${num(squared, 2)} de celle des autres points. Ici, Huber ne protège pas plus que le carré.`, `The squared-error slope is ${num(squared, 2)} away from that of the other points. Here, Huber protects no more than the square does.`);
  return tr(
    `La pente au carré est à ${num(squared, 2)} de celle des autres points, l’absolue à ${num(absolute, 2)} et celle de Huber à ${num(huber, 2)}.`,
    `The squared-error slope is ${num(squared, 2)} away from that of the other points, the absolute-error one ${num(absolute, 2)} and Huber’s ${num(huber, 2)}.`,
  );
}

export function leadLossReading(margin: number): string {
  if (margin < 0) return tr("Du mauvais côté : le 0/1 compte une erreur sans dire de combien avancer, les trois autres le disent.", "On the wrong side: the 0/1 loss counts an error without saying how far to move, the other three do.");
  if (margin === 0) return tr("Sur la frontière, compté comme une erreur : les trois autres pertes demandent d’avancer.", "On the boundary, counted as an error: the other three losses ask you to move forward.");
  if (margin < 1) return tr("Bien classé, mais de peu : le 0/1 ne compte plus rien, les trois autres demandent encore de l’avance.", "Correctly classified, but only just: the 0/1 loss no longer counts anything, the other three still ask for more room.");
  if (margin === 1) return tr("Marge de 1 : la charnière et la perte au carré sont satisfaites, la logistique en demande encore.", "Margin of 1: the hinge and squared losses are satisfied, the logistic loss still asks for more.");
  return tr("Bien classé avec de l’avance : la charnière ne demande plus rien, la logistique de moins en moins, la perte au carré tire le point en arrière.", "Correctly classified with room to spare: the hinge loss asks for nothing more, the logistic loss for less and less, and the squared loss pulls the point back.");
}

/** The two slopes, taken without their sign, where the model gives the probability p to the right answer. */
export function probaLossReading({ p, cross, squared }: { p: number; cross: number; squared: number }): string {
  if (p > 0.9) return tr("Juste et sûr : les deux pentes sont faibles, il reste peu à corriger.", "Right and sure: both slopes are small, there is little left to correct.");
  const ratio = cross / squared;
  const times = num(ratio, ratio >= 10 ? 0 : 1);
  if (p < 0.1) return tr(`Sûr de lui et dans l’erreur : l’entropie croisée corrige ${times} fois plus fort que l’erreur au carré.`, `Sure of itself and wrong: cross-entropy corrects ${times} times harder than squared error.`);
  return tr(`Les deux pertes corrigent, l’entropie croisée ${times} fois plus fort.`, `Both losses correct, cross-entropy ${times} times harder.`);
}

/** The steps taken to arrive on the valley, with the momentum and without it. */
export function momentumReading({ mu, with: kept, without }: { mu: number; with: number; without: number }): string {
  if (mu === 0) return tr("Sans vitesse gardée, c’est la descente du cours : montez μ pour la comparer.", "With no velocity kept, this is the course’s plain descent: raise μ to compare.");
  if (!Number.isFinite(kept)) {
    return Number.isFinite(without)
      ? tr("Trop de momentum : après 500 pas, le point tourne encore autour du minimum.", "Too much momentum: after 500 steps, the point is still circling the minimum.")
      : tr("Ni avec ni sans, 500 pas ne suffisent.", "Neither with nor without it are 500 steps enough.");
  }
  if (!Number.isFinite(without)) return tr(`Sans momentum, 500 pas ne suffisent pas ; avec, ${kept} suffisent.`, `Without momentum, 500 steps aren’t enough; with it, ${kept} are.`);
  const ratio = without / kept;
  if (ratio >= 1.2) return tr(`Le momentum arrive ${num(ratio, 1)} fois plus vite : les allers-retours se compensent, les pas répétés dans le même sens s’additionnent.`, `Momentum arrives ${num(ratio, 1)} times faster: back-and-forth moves cancel out, steps repeated in the same direction add up.`);
  if (ratio <= 1 / 1.2) return tr("Ici le momentum ralentit : le point dépasse le minimum et doit revenir.", "Here momentum slows things down: the point overshoots the minimum and has to come back.");
  return tr("Ici le momentum change peu le nombre de pas.", "Here momentum changes the number of steps very little.");
}

/**
 * Who arrives first when one slope is `ratio` times the other. Steps are Infinity for those that
 * never do; `both` is the momentum allowed to choose its share of speed as well as its step.
 */
export function unevenReading({ ratio, sgd, momentum, adam, both }: { ratio: number; sgd: number; momentum: number; adam: number; both: number }): string {
  const first = () => {
    if (ratio === 1) return tr("Pentes égales : la descente simple bien réglée va droit au but, les deux autres n’apportent rien.", "Equal slopes: a well-tuned plain descent goes straight to the goal, the other two add nothing.");
    if (!Number.isFinite(sgd)) return tr("La descente simple n’arrive plus en 500 pas : un même η pour les deux réglages ne peut pas convenir aux deux pentes.", "Plain descent no longer arrives in 500 steps: the same η for both settings can’t suit both slopes.");
    if (sgd <= Math.min(momentum, adam)) return tr("À cet écart des pentes, la descente simple bien réglée arrive avant le momentum à 0,9 et avant Adam.", "At this gap between the slopes, a well-tuned plain descent arrives before momentum at 0.9 and before Adam.");
    if (adam <= momentum) return tr("Adam arrive avant les deux autres : chaque réglage avance à sa foulée, quand la descente simple doit caler la sienne sur la pente la plus raide.", "Adam arrives before the other two: each setting moves at its own stride, whereas plain descent has to match its step to the steepest slope.");
    return tr("Le momentum à 0,9 arrive le premier : la vitesse accumulée rattrape le réglage à la pente la plus douce.", "Momentum at 0.9 arrives first: the accumulated velocity makes up for the setting with the gentlest slope.");
  };
  const better = both < Math.min(sgd, momentum, adam)
    ? tr(` En réglant aussi sa part de vitesse, le momentum fait mieux encore : ${both} pas.`, ` Tuning its share of velocity too, momentum does even better: ${both} steps.`)
    : "";
  return first() + better;
}

/**
 * How far apart the three optimisers end in the noise, each at its best step,
 * from the largest gap of each over the last epochs.
 */
export function noiseReading(gaps: { sgd: number; momentum: number; adam: number }): string {
  const ranked = ([["la descente simple", "plain descent", gaps.sgd], ["le momentum", "momentum", gaps.momentum], ["Adam", "Adam", gaps.adam]] as const)
    .slice().sort((a, b) => a[2] - b[2]);
  const [first, last] = [ranked[0], ranked[2]];
  const factor = last[2] / first[2];
  if (factor < 4) return tr(`Chacun à son meilleur pas, les trois restent proches : au pire, un facteur ${num(factor, 1)} entre le premier et le dernier.`, `Each at its best step, the three stay close: at worst, a factor of ${num(factor, 1)} between the first and the last.`);
  const than = first[0] === "Adam" ? "qu’Adam" : `que ${first[0]}`;
  return tr(`Chacun à son meilleur pas, ${last[0]} reste nettement derrière : au pire, ${num(factor, 1)} fois plus loin ${than}.`, `Each at its best step, ${last[1]} stays clearly behind: at worst, ${num(factor, 1)} times farther than ${first[1]}.`);
}

/** What a neuron lets back of the error, from the slope of its function at the sum `z`. */
export function activationSlopeReading({ fn, z, slope }: { fn: Fn; z: number; slope: number }): string {
  if (fn === "relu" && z <= 0) return tr("Éteinte : le neurone répond 0, et aucune correction ne remonte par lui pour cette observation.", "Off: the neuron answers 0, and no correction flows back through it for this observation.");
  if (fn === "leaky" && z <= 0) return tr("Côté fuite : 1 % de l’erreur remonte encore, de quoi ranimer le neurone.", "On the leaky side: 1% of the error still flows back, enough to revive the neuron.");
  if (slope >= 0.999) return tr("La pente vaut 1 : l’erreur remonte par ce neurone sans être réduite.", "The slope is 1: the error flows back through this neuron without being reduced.");
  if (slope < 0.05) return tr(`Presque plate : l’erreur qui remonte par ce neurone est divisée par ${Math.round(1 / slope).toLocaleString(LOCALE)}.`, `Almost flat: the error flowing back through this neuron is divided by ${Math.round(1 / slope).toLocaleString(LOCALE)}.`);
  return tr(
    `L’erreur qui remonte par ce neurone est multipliée par ${num(slope)} : ${slope <= 0.5 ? "plus de la moitié" : "une partie"} se perd.`,
    `The error flowing back through this neuron is multiplied by ${num(slope)}: ${slope <= 0.5 ? "more than half of it" : "part of it"} is lost.`,
  );
}

/** `timesText` in English: how `value` compares with `reference`, in words that follow "a slope" and end with "than". */
const timesEnglish = (value: number, reference: number): string => {
  if (!(value > 0 && reference > 0)) return "that can’t be compared with";
  const smaller = value < reference;
  const ratio = smaller ? reference / value : value / reference;
  if (!Number.isFinite(ratio)) return "that can’t be compared with";
  if (ratio < 1.2) return "about equal to";
  const round = Number(ratio.toPrecision(2));
  const grouped = (v: number) => Number(v.toPrecision(2)).toLocaleString(LOCALE);
  const size = round >= 1e9 ? `${grouped(round / 1e9)} billion` : round >= 1e6 ? `${grouped(round / 1e6)} million` : round < 10 ? num(ratio, 1) : grouped(round);
  return `${size} times ${smaller ? "smaller" : "larger"} than`;
};
/** The French and the English of one comparison of slopes. */
const slopeTimes = (value: number, reference: number) => ({ fr: timesText(value, reference), en: timesEnglish(value, reference) });

/** The typical loss slope of the first hidden layer against that of the last, at the start of training. */
export function layersReading({ first, last }: { first: number; last: number }): string {
  const times = slopeTimes(first, last);
  if (!(first <= 0.5)) return tr("Les pentes sont très grandes : au même pas, la descente bouge les poids bien plus fort, au risque de tout dérégler.", "The slopes are very large: at the same step, the descent moves the weights much harder, at the risk of throwing everything off.");
  if (last > 100 * first) return tr(`Le signal s’éteint en remontant : la première couche reçoit une pente ${times.fr} que la dernière couche cachée.`, `The signal fades as it flows back: the first layer receives a slope ${times.en} the last hidden layer’s.`);
  if (last > 3 * first) return tr(`La première couche reçoit une pente ${times.fr} que la dernière : elle apprend ${last > 10 * first ? "bien " : ""}plus lentement.`, `The first layer receives a slope ${times.en} the last one’s: it learns ${last > 10 * first ? "much " : ""}more slowly.`);
  if (Math.max(first, last) < 2e-4) return tr("Toutes les couches reçoivent des pentes minuscules : aucune n’apprendra vite.", "All the layers receive tiny slopes: none of them will learn fast.");
  if (first > 3 * last) return tr(`La première couche reçoit une pente ${times.fr} que la dernière : le signal grossit en remontant.`, `The first layer receives a slope ${times.en} the last one’s: the signal grows as it flows back.`);
  return tr("Les pentes de la première et de la dernière couche sont comparables : moins d’un facteur 3 les sépare.", "The slopes of the first and the last layer are comparable: less than a factor of 3 separates them.");
}

const FN_NAMES_EN: Record<Fn, string> = { sigmoid: "sigmoid", tanh: "tanh", relu: "ReLU", leaky: "leaky ReLU" };

/** Which functions have not learned a deep network, at the depth and step on screen. */
export function depthReading({ behind }: { behind: Fn[] }): string {
  const goal = tr(`${Math.round(100 * GOAL)} % de points bien classés`, `${Math.round(100 * GOAL)}% of points correctly classified`);
  if (behind.length === 0) return tr("À cette profondeur et à ce pas, les quatre fonctions apprennent.", "At this depth and step, all four functions learn.");
  if (behind.length === FNS.length) return tr(`À cette profondeur et à ce pas, aucune des quatre n’atteint ${goal} en fin d’entraînement.`, `At this depth and step, none of the four reaches ${goal} at the end of training.`);
  const named = behind.map((fn) => `la ${NAMES[fn]}`);
  const listed = named.length === 1 ? named[0] : `${named.slice(0, -1).join(", ")} et ${named[named.length - 1]}`;
  const namedEn = behind.map((fn) => `the ${FN_NAMES_EN[fn]}`);
  const listedEn = namedEn.length === 1 ? namedEn[0] : `${namedEn.slice(0, -1).join(", ")} and ${namedEn[namedEn.length - 1]}`;
  return tr(
    `En fin d’entraînement, ${listed} ${named.length === 1 ? "reste" : "restent"} sous ${goal}.`,
    `At the end of training, ${listedEn} ${namedEn.length === 1 ? "stays" : "stay"} below ${goal}.`,
  );
}


/** What happens at one step of the backward pass of the course network, from its figures. */
export function backwardReading({ step, pass }: { step: number; pass: Walk }): string {
  const off = pass.h.flatMap((h, j) => (h > 0 ? [] : [j + 1]));
  if (step === 0) {
    const silent = off.length === 2 ? tr(" Les deux neurones sont éteints.", " Both neurons are off.") : off.length === 1 ? tr(` Le neurone ${off[0]} est éteint.`, ` Neuron ${off[0]} is off.`) : "";
    return tr(`Le passage avant calcule et garde les sommes et les sorties : le retour s’en servira.${silent}`, `The forward pass computes and keeps the sums and the outputs: the backward pass will use them.${silent}`);
  }
  if (pass.error === 0) {
    return step === 1
      ? tr("La réponse est juste : il n’y a rien à corriger.", "The answer is right: there is nothing to correct.")
      : tr("Sans erreur, il n’y a rien à faire remonter : les neuf pentes sont nulles.", "With no error, there is nothing to send back: all nine slopes are zero.");
  }
  if (step === 1) return pass.error > 0 ? tr("La réponse est trop haute : l’erreur est positive.", "The answer is too high: the error is positive.") : tr("La réponse est trop basse : l’erreur est négative.", "The answer is too low: the error is negative.");
  if (step === 2) {
    if (off.length === 2) return tr("Les deux neurones sont éteints. Aucun poids venant des neurones cachés ne reçoit rien ; seul le biais c reçoit l’erreur.", "Both neurons are off. No weight coming from the hidden neurons receives anything; only the bias c receives the error.");
    const silent = off.length === 1 ? tr(` Celui du neurone ${off[0]}, éteint, ne reçoit rien.`, ` The one for neuron ${off[0]}, which is off, receives nothing.`) : "";
    return tr(`Chaque poids de sortie reçoit l’erreur multipliée par ce qui est entré par lui.${silent}`, `Each output weight receives the error multiplied by what came in through it.${silent}`);
  }
  if (step === 3) {
    if (off.length === 2) return tr("Les deux neurones sont éteints : aucune erreur ne leur arrive.", "Both neurons are off: no error reaches them.");
    if (off.length === 1) return tr(`Le neurone ${3 - off[0]} reçoit l’erreur multipliée par v${off[0] === 1 ? "₂" : "₁"} ; le neurone ${off[0]}, éteint, ne reçoit rien.`, `Neuron ${3 - off[0]} receives the error multiplied by v${off[0] === 1 ? "₂" : "₁"}; neuron ${off[0]}, which is off, receives nothing.`);
    return tr("Chaque neurone reçoit l’erreur multipliée par son poids de sortie.", "Each neuron receives the error multiplied by its output weight.");
  }
  const nothing = Object.values(pass.slope).filter((v) => v === 0).length;
  return tr(
    `Le retour est fini : les neuf pentes sont connues${nothing > 0 ? `, dont ${nothing} ${nothing > 1 ? "nulles" : "nulle"}` : ""}.`,
    `The backward pass is done: all nine slopes are known${nothing > 0 ? `, ${nothing} of them zero` : ""}.`,
  );
}

/** One weight: its slope from the backward pass, beside the one measured by moving it. */
export function weightReading({ slope, measured }: { slope: number; measured: number }): string {
  if (Math.abs(measured - slope) > 1e-4 * (1 + Math.abs(slope))) return tr("Au coude : un neurone passe juste par 0. La rétropropagation prend la pente d’un côté, la mesure fait la moyenne des deux.", "At the kink: a neuron passes exactly through 0. Backpropagation takes the slope on one side, the measurement averages the two.");
  if (slope === 0) return tr("La perte ne bouge pas quand on bouge à peine ce poids : le retour ne lui envoie rien.", "The loss doesn’t move when you barely move this weight: the backward pass sends nothing to it.");
  return slope > 0
    ? tr("Augmenter ce poids fait monter la perte : la descente le diminuera.", "Increasing this weight raises the loss: descent will decrease it.")
    : tr("Augmenter ce poids fait baisser la perte : la descente l’augmentera.", "Increasing this weight lowers the loss: descent will increase it.");
}

/** How many times more multiplications one weight at a time asks for. */
export function costReading({ ratio }: { ratio: number }): string {
  return tr(
    `Pour obtenir toutes les pentes, un poids à la fois demande ${Math.round(ratio).toLocaleString(LOCALE)} fois plus de multiplications que la rétropropagation.`,
    `To get all the slopes, one weight at a time takes ${Math.round(ratio).toLocaleString(LOCALE)} times more multiplications than backpropagation.`,
  );
}

// ---- Bagging ----

/** The spread of the bootstrap draws beside the spread a formula gives. */
export function resampleReading({ spread, formula, draws }: { spread: number; formula: number; draws: number }): string {
  const share = spread / formula;
  const percent = `${Math.round(share * 100)} %`;
  const percentEn = `${Math.round(share * 100)}%`;
  if (draws < 50) return tr(`Avec ${draws} tirages, l’écart-type mesuré reste incertain : ici ${percent} de celui de la formule.`, `With ${draws} draws, the measured standard deviation stays uncertain: here ${percentEn} of the formula’s.`);
  if (Math.abs(share - 1) <= 0.1) return tr("Les tirages retrouvent l’écart-type de la formule, sans l’utiliser.", "The draws recover the formula’s standard deviation, without using it.");
  return tr(`L’écart-type des tirages vaut ${percent} de celui de la formule.`, `The standard deviation of the draws is ${percentEn} of the formula’s.`);
}

/** The average of the models beside the same model fitted once on the whole sample. */
export function averageReading({ count, average, single }: { count: number; average: number; single: number }): string {
  if (count === 1) return tr("Un seul modèle, appris sur un tirage : il n’y a encore rien à moyenner.", "A single model, trained on one draw: there is nothing to average yet.");
  if (average < 0.9 * single) return tr("La moyenne se trompe moins que le même modèle appris une fois sur tout l’échantillon.", "The average is wrong less often than the same model trained once on the whole sample.");
  if (average > 1.1 * single) return tr("La moyenne se trompe encore plus que le modèle appris une fois sur tout l’échantillon.", "The average is wrong even more often than the model trained once on the whole sample.");
  return tr("La moyenne fait à peu près comme le modèle appris une fois sur tout l’échantillon.", "The average does about as well as the model trained once on the whole sample.");
}

type BiasVariance = { bias2: number; variance: number };
/** Under this squared bias, a model of the bagging fiche follows the curve. */
const SMALL_BIAS = 0.01;

/** Over many samples: what averaging takes off the variance, and what it leaves of the bias. */
export function biasVarianceReading({ one, bag }: { one: BiasVariance; bag: BiasVariance }): string {
  const ratio = one.variance / bag.variance;
  if (ratio < 1.25) return tr("La moyenne change peu la variance : ce modèle variait déjà peu d’un échantillon à l’autre.", "Averaging changes the variance little: this model already varied little from one sample to the next.");
  const bias = bag.bias2 > SMALL_BIAS
    ? tr(`Le biais², lui, reste grand : ${num(bag.bias2, 3)}.`, `The bias², on the other hand, stays large: ${num(bag.bias2, 3)}.`)
    : tr(`Le biais² reste petit : ${tiny(bag.bias2)}.`, `The bias² stays small: ${tiny(bag.bias2)}.`);
  return tr(`La moyenne divise la variance par ${num(ratio, 1)} et en retire ${num(one.variance - bag.variance, 3)}. ${bias}`, `Averaging divides the variance by ${num(ratio, 1)} and removes ${num(one.variance - bag.variance, 3)} of it. ${bias}`);
}


/** "none", the singular, or the number and the plural. */
const counted = (n: number, none: string, one: string, many: string) => (n === 0 ? none : n === 1 ? `1 ${one}` : `${n} ${many}`);

/** The four cells of the confusion matrix, read along the lines, along the columns, or over everybody. */
export function directionReading(direction: "row" | "column" | "total", { tp, fn, fp, tn }: { tp: number; fn: number; fp: number; tn: number }): string {
  const [defaults, calm, refused, accepted] = [tp + fn, fp + tn, tp + fp, fn + tn];
  const n = defaults + calm;
  if (direction === "row") {
    const good = fp === 0 ? "aucun ne l’est" : fp === 1 ? "1 l’est aussi" : `${fp} le sont aussi`;
    const goodEn = fp === 0 ? "none is" : fp === 1 ? "1 is too" : `${fp} are too`;
    return tr(
      `Sur les ${defaults} clients qui ont fait défaut, ${counted(tp, "aucun n’est refusé", "est refusé", "sont refusés")} ; sur les ${calm} bons clients, ${good}.`,
      `Of the ${plural(defaults, "client", "clients")} who defaulted, ${counted(tp, "none is turned down", "is turned down", "are turned down")}; of the ${plural(calm, "good client", "good clients")}, ${goodEn}.`,
    );
  }
  if (direction === "column") {
    if (refused === 0) return tr("Aucun client n’est refusé : la colonne des refus est vide, et la précision n’est pas définie.", "No client is turned down: the column of refusals is empty, and precision is not defined.");
    if (accepted === 0) return tr(`Tous les clients sont refusés : sur les ${n}, ${counted(tp, "aucun ne fait défaut", "fait défaut", "font défaut")}.`, `All the clients are turned down: of the ${n}, ${counted(tp, "none defaults", "defaults", "default")}.`);
    const first = tr(refused === 1 ? "Sur le seul client refusé" : `Sur les ${refused} clients refusés`, refused === 1 ? "Of the single client turned down" : `Of the ${refused} clients turned down`);
    return tr(
      `${first}, ${counted(tp, "aucun ne fait défaut", "fait défaut", "font défaut")} ; sur les ${accepted} acceptés, ${counted(fn, "aucun ne fait défaut", "fait défaut", "font défaut")}.`,
      `${first}, ${counted(tp, "none defaults", "defaults", "default")}; of the ${accepted} accepted, ${counted(fn, "none defaults", "defaults", "default")}.`,
    );
  }
  const right = tp + tn;
  const compared = calm > right ? `${calm}, davantage que le modèle` : calm < right ? `${calm}, moins que le modèle` : "autant";
  const comparedEn = calm > right ? `${calm}, more than the model` : calm < right ? `${calm}, fewer than the model` : "as many";
  return tr(
    `${right} clients sur ${n} sont dans les bonnes cases. Accepter tout le monde en mettrait ${compared}.`,
    `${right} clients out of ${n} are in the right cells. Accepting everybody would put ${comparedEn}.`,
  );
}

/** One cell of a matrix of many classes; `row` and `column` are its shares of its line and of its column. */
export function cellReading({ truth, answered, count, row, column }: { truth: number; answered: number; count: number; row: number; column: number }): string {
  if (truth === answered) {
    if (count === 0) return tr(`Aucun ${truth} n’est bien lu.`, `No ${truth} is read correctly.`);
    return tr(
      `${count === 1 ? `Une image de ${truth} est bien lue` : `${count} images de ${truth} sont bien lues`} : le rappel du ${truth} est de ${percent(row)}, sa précision de ${percent(column)}.`,
      `${count === 1 ? `One image of the digit ${truth} is read correctly` : `${count} images of the digit ${truth} are read correctly`}: the recall for ${truth} is ${percent(row)}, its precision ${percent(column)}.`,
    );
  }
  if (count === 0) return tr(`Aucun ${truth} n’est pris pour un ${answered}.`, `No ${truth} is mistaken for ${aDigit(answered)}.`);
  const subject = tr(
    count === 1 ? `Une image de ${truth} est prise pour un ${answered}` : `${count} images de ${truth} sont prises pour des ${answered}`,
    count === 1 ? `One image of the digit ${truth} is mistaken for ${aDigit(answered)}` : `${count} images of the digit ${truth} are mistaken for ${aDigit(answered)}`,
  );
  return tr(`${subject} : ${percent(row)} des ${truth}, et ${percent(column)} de tout ce qui est appelé ${answered}.`, `${subject}: ${percent(row)} of the ${truth}s, and ${percent(column)} of everything called ${answered}.`);
}

type Errors = { falsePositive: number; falseNegative: number };
/** Under this gap, two error rates are told to be about the same. */
const SAME = 0.02;

/** Who bears more of each error, between group A and group B. */
export function groupReading(a: Errors, b: Errors): string {
  const refusedApart = Math.abs(a.falsePositive - b.falsePositive) >= SAME;
  const missedApart = Math.abs(a.falseNegative - b.falseNegative) >= SAME;
  if (!refusedApart && !missedApart) return tr("Les deux groupes subissent à peu près les mêmes erreurs : les écarts restent sous 2 points.", "Both groups suffer about the same errors: the gaps stay under 2 points.");
  if (!refusedApart) {
    const [name, more, less] = a.falseNegative > b.falseNegative ? ["A", a, b] : ["B", b, a];
    return tr(
      `Les bons clients des deux groupes sont refusés à peu près autant, mais les défauts passent plus souvent dans le groupe ${name} (${percent(more.falseNegative)} contre ${percent(less.falseNegative)}).`,
      `Good clients are turned down about equally in both groups, but defaults slip through more often in group ${name} (${percent(more.falseNegative)} versus ${percent(less.falseNegative)}).`,
    );
  }
  const [name, hit, spared] = a.falsePositive > b.falsePositive ? ["A", a, b] : ["B", b, a];
  const refused = tr(
    `Les bons clients du groupe ${name} sont refusés plus souvent (${percent(hit.falsePositive)} contre ${percent(spared.falsePositive)})`,
    `Good clients in group ${name} are turned down more often (${percent(hit.falsePositive)} versus ${percent(spared.falsePositive)})`,
  );
  if (!missedApart) return tr(`${refused}, pour des défauts manqués à peu près égaux.`, `${refused}, for about equal missed defaults.`);
  const missed = `(${percent(hit.falseNegative)} ${tr("contre", "versus")} ${percent(spared.falseNegative)})`;
  return tr(
    `${refused}, et ses défauts passent ${hit.falseNegative < spared.falseNegative ? "moins souvent" : "aussi plus souvent"} ${missed}.`,
    `${refused}, and its defaults slip through ${hit.falseNegative < spared.falseNegative ? "less often" : "more often too"} ${missed}.`,
  );
}

// ——— Rewriting columns ———

/** The picture of a column once written; `share` is the part of the axis the middle nine clients out of ten take. */
export function columnReading({ writing, share, far }: { writing: Writing; share: number; far: boolean }): string {
  const nine = tr("les 9 clients sur 10 du milieu", "the middle 9 clients out of 10");
  if (writing === "clipped") {
    return tr(
      `Rognée puis centrée-réduite, la colonne remplit l’axe : ${nine} en occupent ${percent(share)}.${far ? " Le client hors norme est ramené au repère des 99 %." : ""}`,
      `Clipped then standardized, the column fills the axis: ${nine} take up ${percent(share)} of it.${far ? " The outlier client is brought back to the 99% mark." : ""}`,
    );
  }
  const start = writing === "raw"
    ? tr(`En euros, ${nine} tiennent sur ${percent(share)} de l’axe.`, `In euros, ${nine} fit on ${percent(share)} of the axis.`)
    : tr(
      `${writing === "zscore" ? "Centrer et réduire" : "Ramener entre 0 et 1"} change les nombres, pas le dessin : ${nine} tiennent sur ${percent(share)} de l’axe, comme en euros.`,
      `${writing === "zscore" ? "Standardizing" : "Rescaling to between 0 and 1"} changes the numbers, not the picture: ${nine} fit on ${percent(share)} of the axis, just as in euros.`,
    );
  return far && share < 0.2 ? tr(`${start} Le client hors norme prend l’essentiel de la place.`, `${start} The outlier client takes up most of the room.`) : start;
}

type Errs = { knn: number; ridge: number; ols: number; tree: number };
/** Beyond this, a method errs clearly more than with standardised columns. */
const CLEARLY = 0.02;

/** How the unit of the income is named. */
export const UNIT_WORDS: Record<Unit, string> = {
  1: tr("euros", "euros"),
  1000: tr("milliers d’euros", "thousands of euros"),
  1000000: tr("millions d’euros", "millions of euros"),
};

/** Which methods the unit of the income hurts, against the same methods on standardised columns. */
export function unitReading({ unit, standard, errors, reference }: { unit: Unit; standard: boolean; errors: Errs; reference: Errs }): string {
  if (standard) {
    const all = Object.values(errors);
    return tr(
      `Chaque colonne comptée en écarts-types, l’unité n’a plus d’effet : les quatre méthodes se trompent sur ${percent(Math.min(...all))} à ${percent(Math.max(...all))} des clients.`,
      `With every column counted in standard deviations, the unit no longer matters: the four methods are wrong on ${percent(Math.min(...all))} to ${percent(Math.max(...all))} of the clients.`,
    );
  }
  const start = tr(`Avec le revenu en ${UNIT_WORDS[unit]}, sans standardiser,`, `With income in ${UNIT_WORDS[unit]}, without standardizing,`);
  const knn = errors.knn - reference.knn > CLEARLY;
  const ridge = errors.ridge - reference.ridge > CLEARLY;
  const rest = tr("la droite sans pénalité et l’arbre ne changent pas.", "the unpenalized line and the tree don’t change.");
  if (knn && ridge) return tr(`${start} les plus proches voisins et la régression ridge se trompent nettement plus qu’avec des colonnes standardisées. ${rest[0].toUpperCase()}${rest.slice(1)}`, `${start} nearest neighbors and ridge regression are wrong clearly more often than with standardized columns. ${rest[0].toUpperCase()}${rest.slice(1)}`);
  if (ridge) return tr(`${start} la régression ridge se trompe nettement plus qu’avec des colonnes standardisées. Les voisins y perdent peu : dans leurs distances, le revenu compte alors moins que l’endettement, sans disparaître ; ${rest}`, `${start} ridge regression is wrong clearly more often than with standardized columns. Neighbors lose little here: in their distances, income then counts for less than debt, without vanishing; ${rest}`);
  if (knn) return tr(`${start} les plus proches voisins se trompent nettement plus qu’avec des colonnes standardisées. La pénalité s’en tire ici ; ${rest}`, `${start} nearest neighbors are wrong clearly more often than with standardized columns. The penalty copes here; ${rest}`);
  return tr(`${start} les quatre méthodes se trompent à peu près autant qu’avec des colonnes standardisées : cette unité tombe bien.`, `${start} all four methods are wrong about as often as with standardized columns: this unit happens to suit them.`);
}

/** What the model announces for new clients, against their true risk, by the numbers they are written with; `rise` is how much more indebted they are. */
export function arrivalReading({ source, n, rise, announced, real }: { source: Source; n: number; rise: number; announced: number; real: number }): string {
  const gap = announced - real;
  const near = Math.abs(gap) < (source === "own" ? 0.05 : 0.06);
  const imperfect = tr("le modèle, appris sur 300 clients, n’est pas parfait.", "the model, trained on 300 clients, isn’t perfect.");
  if (n === 1) {
    if (source === "own") return tr("Seul, ce client est sa propre moyenne : écrit avec ses propres chiffres, il devient un client ordinaire, quel que soit son endettement.", "Alone, this client is its own average: written with its own numbers, it becomes an ordinary client, whatever its debt.");
    if (source === "train") {
      const start = tr("Écrit avec les nombres de l’entraînement, ce client garde son endettement", "Written with the training numbers, this client keeps its debt level");
      return near
        ? tr(`${start} : le risque annoncé est proche de son risque réel.`, `${start}: the announced risk is close to its true risk.`)
        : tr(`${start}, mais le risque annoncé s’écarte de son risque réel : ${imperfect}`, `${start}, but the announced risk differs from its true risk: ${imperfect}`);
    }
    return near
      ? tr("Mêlé à l’entraînement, ce client déplace à peine la moyenne : le risque annoncé est proche de son risque réel.", "Mixed into the training set, this client barely moves the average: the announced risk is close to its true risk.")
      : tr("Mêlé à l’entraînement, ce client déplace un peu la moyenne : le risque annoncé s’écarte de son risque réel.", "Mixed into the training set, this client moves the average a little: the announced risk differs from its true risk.");
  }
  if (source === "own") {
    const start = tr("Écrits avec leurs propres chiffres, les nouveaux clients", "Written with their own numbers, the new clients");
    const told = tr(gap < 0 ? "moins" : "plus", gap < 0 ? "fewer" : "more");
    if (rise === 0) {
      if (near) return tr("Aucune hausse ici : écrits avec leurs propres chiffres, les nouveaux clients reçoivent une annonce proche de leur risque réel.", "No increase here: written with their own numbers, the new clients get an announcement close to their true risk.");
      return tr(
        `${start} sont ramenés à la moyenne : le modèle annonce ${told} de défauts que leur risque réel, car ce lot est, par hasard, ${gap < 0 ? "plus" : "moins"} risqué que d’habitude.`,
        `${start} are pulled back to the average: the model announces ${told} defaults than their true risk, because this batch happens to be ${gap < 0 ? "riskier" : "less risky"} than usual.`,
      );
    }
    if (near) return tr(`${start} perdent leur hausse d’endettement. L’annonce tombe ici près de leur risque réel par hasard : elle serait la même sans hausse.`, `${start} lose their rise in debt. The announcement lands close to their true risk here by chance: it would be the same without a rise.`);
    return gap < 0
      ? tr(`${start} paraissent aussi peu endettés que d’habitude : le modèle annonce moins de défauts que leur risque réel.`, `${start} look as little indebted as usual: the model announces fewer defaults than their true risk.`)
      : tr(`${start} perdent ce qui les distingue : le modèle annonce plus de défauts que leur risque réel.`, `${start} lose what sets them apart: the model announces more defaults than their true risk.`);
  }
  const apart = tr(`l’annonce s’écarte de leur risque réel : ${imperfect}`, `the announcement differs from their true risk: ${imperfect}`);
  if (source === "train") {
    const start = tr("Écrits avec les nombres de l’entraînement,", "Written with the training numbers,");
    return near
      ? tr(`${start} les nouveaux clients gardent leur endettement : l’annonce est proche de leur risque réel.`, `${start} the new clients keep their debt level: the announcement is close to their true risk.`)
      : tr(`${start} ${apart}`, `With the new clients written with the training numbers, ${apart}`);
  }
  // Mixed in, they pull the mean towards themselves: a few points short are then a good part of their rise.
  if (rise > 0 && gap < -0.04) return tr("Mêlés à l’entraînement, les nouveaux clients tirent la moyenne vers eux : une partie de la hausse disparaît.", "Mixed into the training set, the new clients pull the average toward themselves: part of the rise disappears.");
  return near
    ? tr("Mêlés à l’entraînement, les nouveaux clients reçoivent ici une annonce proche de leur risque réel.", "Mixed into the training set, the new clients get an announcement close to their true risk here.")
    : tr(`Mêlés à l’entraînement, ${apart}`, `With the new clients mixed into the training set, ${apart}`);
}

/** The six models of the boundaries fiche, as they are named. */
export const MODEL_NAMES: Record<Model, string> = {
  line: tr("droite (logistique)", "line (logistic)"),
  knn: tr("15 voisins", "15 neighbors"),
  tree: tr("arbre", "tree"),
  forest: tr("forêt", "forest"),
  kernel: tr("SVM à noyau", "kernel SVM"),
  net: tr("réseau", "network"),
};

const SHAPES: Record<Model, string> = {
  line: tr("La frontière est une droite, quoi qu’il arrive.", "The boundary is a straight line, whatever happens."),
  knn: tr("La frontière suit les 15 voisins de chaque point : aucune forme n’est imposée.", "The boundary follows the 15 neighbors of each point: no shape is imposed."),
  tree: tr("La frontière est faite de marches parallèles aux axes : chaque question coupe une seule variable.", "The boundary is made of steps parallel to the axes: each question splits a single feature."),
  forest: tr("La frontière vient de la moyenne de 100 arbres : encore des marches, plus petites et plus nombreuses.", "The boundary comes from the average of 100 trees: still steps, smaller and more numerous."),
  kernel: tr("La frontière est une courbe lisse, portée par une partie des clients, les vecteurs de support.", "The boundary is a smooth curve, carried by some of the clients, the support vectors."),
  net: tr("La frontière est faite de morceaux droits mis bout à bout, par des neurones ReLU.", "The boundary is made of straight pieces laid end to end, by ReLU neurons."),
};

const points = (v: number) => num(v * 100, 1);

/** The one answer of a model whose boundary does not cross the square. */
export const ALONE_WORDS: Record<Alone, string> = { default: tr("défaut", "default"), repaid: tr("remboursé", "repaid") };

/** The shape a model draws, how far from the true rule it stays here, and whether it learnt its own clients by heart. */
export function boundaryReading({ model, error, best, train, alone }: { model: Model; error: number; best: number; train: number; alone?: Alone }): string {
  const gap = error - best;
  const against = alone ? tr(`Ici, elle ne traverse même pas le carré : le modèle répond « ${ALONE_WORDS[alone]} » partout, et la vraie règle ferait mieux de ${points(gap)} points.`, `Here, it doesn’t even cross the square: the model answers “${ALONE_WORDS[alone]}” everywhere, and the true rule would do better by ${points(gap)} points.`)
    : gap < 0.02 ? tr("Ici, le modèle fait presque aussi bien que la vraie règle.", "Here, the model does almost as well as the true rule.")
    : gap <= 0.1 ? tr(`Ici, la vraie règle ferait mieux de ${points(gap)} points.`, `Here, the true rule would do better by ${points(gap)} points.`)
    : tr(`Ici, cette forme ne convient pas : la vraie règle ferait mieux de ${points(gap)} points.`, `Here, this shape doesn’t fit: the true rule would do better by ${points(gap)} points.`);
  const heart = error - train > 0.05
    ? tr(` Sur ses propres clients, il ne se trompe que sur ${percent(train)} : il en a aussi appris le hasard.`, ` On its own clients, it is wrong on only ${percent(train)}: it has learned their noise too.`)
    : "";
  return `${SHAPES[model]} ${against}${heart}`;
}

/** What two models side by side agree and disagree on. */
export function pairReading({ a, b, apart, clients, errors }: { a: Model; b: Model } & Pair): string {
  if (a === b) return tr("C’est deux fois le même modèle : choisissez-en deux différents.", "This is the same model twice: pick two different ones.");
  if (apart < 0.01) return tr(`Les deux modèles répondent presque toujours pareil : ${clients} clients sur 2 000 seulement les séparent.`, `The two models almost always answer the same: only ${clients} clients out of 2,000 set them apart.`);
  if (Math.abs(errors[0] - errors[1]) < 0.01) return tr(`Presque la même erreur, mais ${clients} clients sur 2 000 sont jugés différemment : la note ne dit pas lesquels.`, `Almost the same error, but ${clients} clients out of 2,000 are judged differently: the score doesn’t say which.`);
  const weaker = errors[0] > errors[1] ? 0 : 1;
  // Where they differ one is right and the other wrong, so the weaker one is right on what the gap leaves of half.
  const right = Math.round(50 * (1 - Math.abs(errors[0] - errors[1]) / apart));
  return tr(
    `Les deux diffèrent sur ${clients} des 2 000 clients. Pour ${right} % d’entre eux, c’est pourtant le modèle qui se trompe le plus au total qui a raison : ${MODEL_NAMES[weaker ? b : a]}.`,
    `The two differ on ${clients} of the 2,000 clients. For ${right}% of them, though, the model that is wrong more often overall is the one that is right: ${MODEL_NAMES[weaker ? b : a]}.`,
  );
}

/** How a model does where it has no data, against the true rule there: some zones are harder than others for anyone. */
export function farReading({ limit, far, best }: { limit: number; far: number | undefined; best: number | undefined }): string {
  if (limit >= 1 || far === undefined || best === undefined) return tr("Les clients d’entraînement couvrent tout le carré : aucune zone n’est inconnue du modèle.", "The training clients cover the whole square: no zone is unknown to the model.");
  if (far - best > 0.03) return tr(`Là où il n’a vu aucun client, le modèle fait ${points(far - best)} points d’erreur de plus que la vraie règle : il y prolonge sa forme, sans rien pour la corriger.`, `Where it has seen no client, the model makes ${points(far - best)} more points of error than the true rule: it extends its shape there, with nothing to correct it.`);
  return tr("Ici, la forme prolongée fait à peu près aussi bien que la vraie règle. Rien ne le garantissait : le modèle n’a vu aucun client là-bas.", "Here, the extended shape does about as well as the true rule. Nothing guaranteed that: the model has seen no client there.");
}


// ---- The mountain: what the ground says under the walker, and where a descent ends ----

const STEEP_WORDS = (steep: number) => (steep < 0.5 ? tr("douce", "gentle") : steep < 1.5 ? tr("marquée", "noticeable") : tr("raide", "steep"));

/** The ground under the walker: where it climbs and how hard, or what kind of flat spot the walker stands on. */
export function groundReading({ steep, up, down, spot }: { steep: number; up: string; down: string; spot: Spot | null }): string {
  if (spot === "sommet") return tr("Ici la pente est nulle et le sol redescend de tous côtés : un sommet. La descente s’y croirait arrivée, alors qu’un sommet n’est pas un minimum.", "Here the slope is zero and the ground falls away on every side: a summit. The descent would think it had arrived, yet a summit is not a minimum.");
  if (spot === "creux") return tr("Ici la pente est nulle et le sol remonte de tous côtés : un creux. C’est un minimum, au moins autour d’ici.", "Here the slope is zero and the ground rises on every side: a dip. It is a minimum, at least around here.");
  if (spot === "col") return tr("Ici la pente est nulle, mais le sol remonte d’un côté et redescend de l’autre : un col. Le moindre écart fait repartir la descente.", "Here the slope is zero, but the ground rises on one side and falls on the other: a saddle. The slightest nudge sets the descent moving again.");
  if (spot === "plat") return tr("Le sol est plat ici : la pente est nulle, et la descente n’a aucune raison de bouger.", "The ground is flat here: the slope is zero, and the descent has no reason to move.");
  return tr(`Le sol monte vers ${up}, d’une pente ${STEEP_WORDS(steep)}. Le pas de la descente part à l’opposé, vers ${down}.`, `The ground rises toward ${up}, with a ${STEEP_WORDS(steep)} slope. The descent step goes the opposite way, toward ${down}.`);
}

/** Where a walk down the slope has got to, and whether that is the lowest ground of the map. */
export function landingReading({ steps, altitude, floor, slope, edge, spot }: {
  steps: number; altitude: number; floor: number; slope: number; edge: boolean; spot: Spot | null;
}): string {
  if (steps === 0) return tr("Le point est encore au départ : lancez la lecture, ou avancez d’un pas.", "The point is still at the start: press Play, or move one step.");
  if (edge && slope >= FLAT) return tr("Elle a touché le bord de la carte : avec ce pas, elle a été projetée hors du relief.", "It has touched the edge of the map: with this step, it was thrown off the terrain.");
  if (slope >= FLAT) return tr(`Après ${several(steps, "pas", "pas")}, la pente est encore de ${num(slope, 2)} : la descente n’a pas fini.`, `After ${plural(steps, "step", "steps")}, the slope is still ${num(slope, 2)}: the descent isn’t done.`);
  if (spot === "sommet") return tr("Elle ne bouge plus, mais elle est sur un sommet : la pente y est nulle, et la descente s’y croit arrivée.", "It no longer moves, but it is on a summit: the slope is zero there, and the descent thinks it has arrived.");
  if (spot === "col") return tr("Elle s’est arrêtée sur un col : la pente y est nulle, mais ce n’est pas un minimum.", "It stopped on a saddle: the slope is zero there, but it is not a minimum.");
  if (altitude < floor + NEAR) return tr(`Arrivée au creux le plus profond du relief, à l’altitude ${num(altitude, 2)}.`, `Arrived at the deepest dip of the terrain, at altitude ${num(altitude, 2)}.`);
  return tr(
    `Arrêtée à l’altitude ${num(altitude, 2)}, alors que le point le plus bas du relief est à ${num(floor, 2)} : la pente est nulle ici aussi, et la descente ne peut pas savoir qu’il existe mieux.`,
    `Stopped at altitude ${num(altitude, 2)}, while the lowest point of the terrain is at ${num(floor, 2)}: the slope is zero here too, and the descent can’t know there is something better.`,
  );
}

/** What a sculpted relief holds, and whether the walk from the chosen start reaches its lowest point. */
export function reliefReading({ summits, basins, floor, altitude }: { summits: number; basins: number; floor: number; altitude: number }): string {
  const made = tr(`${several(summits, "sommet", "sommets")} et ${several(basins, "creux", "creux")}`, `${plural(summits, "summit", "summits")} and ${plural(basins, "dip", "dips")}`);
  if (basins === 0) return tr(`Ce relief n’a que ${several(summits, "sommet", "sommets")} : aucun creux à creuser, donc le point le plus bas est sur le bord de la carte.`, `This terrain has only ${plural(summits, "summit", "summits")}: no dip to dig, so the lowest point is on the edge of the map.`);
  if (altitude < floor + NEAR) return tr(`${made[0].toUpperCase()}${made.slice(1)}. La descente depuis votre départ arrive au point le plus bas.`, `${made[0].toUpperCase()}${made.slice(1)}. The descent from your start reaches the lowest point.`);
  return tr(
    `${made[0].toUpperCase()}${made.slice(1)}. La descente depuis votre départ s’arrête à ${num(altitude, 2)}, au-dessus du point le plus bas (${num(floor, 2)}) : changez de départ, et elle ira ailleurs.`,
    `${made[0].toUpperCase()}${made.slice(1)}. The descent from your start stops at ${num(altitude, 2)}, above the lowest point (${num(floor, 2)}): change the start, and it will go elsewhere.`,
  );
}


// ---- The encoding: what a written category lets a model do ----

const thousands = (v: number) => tr(`${num(v, 0)} k€`, `€${num(v, 0)}k`);

/** What a neighbourhood written as one number, or as one column each, lets the model say. */
export function encodingReading({ scheme, order, test, noise }: { scheme: EncodingScheme; order: EncodingOrder; test: number; noise: number }): string {
  if (scheme === "codes" && order === "price") {
    return tr(
      `Rangés du moins cher au plus cher, les codes montent avec les prix, et une droite les suit presque : ${thousands(test)} d’erreur. Mais pour choisir cet ordre, il a fallu connaître les prix que l’on veut prédire.`,
      `Ranked from cheapest to most expensive, the codes rise with the prices, and a line follows them almost exactly: ${thousands(test)} of error. But to choose this order, you had to know the very prices you want to predict.`,
    );
  }
  if (scheme === "codes") {
    return tr(
      `Le modèle ne connaît qu’un nombre par quartier : il trace une droite sur les codes, comme si chaque quartier valait le précédent plus un. Il se trompe de ${thousands(test)}, soit ${num(test / noise, 1)} fois le hasard.`,
      `The model knows only one number per neighborhood: it draws a line through the codes, as if each neighborhood were worth the previous one plus one. It is off by ${thousands(test)}, or ${num(test / noise, 1)} times the noise floor.`,
    );
  }
  return tr(
    `Chaque quartier a sa colonne, donc son propre prix, sans ordre imposé. L’erreur, ${thousands(test)}, est tout près du hasard (${thousands(noise)}), que nul modèle ne peut passer.`,
    `Each neighborhood has its own column, hence its own price, with no imposed order. The error, ${thousands(test)}, is very close to the noise floor (${thousands(noise)}), which no model can get below.`,
  );
}

/** The columns of the three ways of writing a neighbourhood as columns, and whether they say anything the others do not. */
export function columnsReading({ scheme, rank, columns }: { scheme: EncodingScheme; rank: number; columns: number }): string {
  if (scheme === "onehot") return tr("Une colonne par quartier et pas de constante : chaque coefficient est le prix moyen de son quartier. Aucune colonne ne répète les autres.", "One column per neighborhood and no constant: each coefficient is the average price of its neighborhood. No column repeats the others.");
  if (scheme === "drop") return tr("Une colonne de moins et une constante : la constante est le prix du quartier laissé de côté, la référence, et chaque coefficient est l’écart avec lui. Aucune colonne ne répète les autres.", "One column fewer and a constant: the constant is the price of the neighborhood left out, the reference, and each coefficient is the difference from it. No column repeats the others.");
  if (scheme === "trap") {
    return tr(
      `Toutes les colonnes et une constante : les colonnes des quartiers s’additionnent pour refaire la constante. Il n’y a que ${rank} colonnes indépendantes sur ${columns} : une infinité de coefficients donnent les mêmes prix, et aucun n’a de sens pris seul.`,
      `All the columns and a constant: the neighborhood columns add up to make the constant again. There are only ${rank} independent columns out of ${columns}: infinitely many coefficients give the same prices, and none of them means anything on its own.`,
    );
  }
  return tr("Un seul nombre par quartier : une seule colonne en plus de la constante.", "A single number per neighborhood: just one column besides the constant.");
}

/** How well the price of a neighbourhood with few sales is known, and what pulling it toward the average costs. */
export function rareReading({ n, pull, bias, spread }: { n: number; pull: number; bias: number; spread: number }): string {
  const sales = tr(several(n, "vente", "ventes"), plural(n, "sale", "sales"));
  if (pull === 0) return tr(`Avec ${sales}, l’estimation du prix du quartier change de ${thousands(spread)} environ d’un tirage à l’autre, et reste juste en moyenne.`, `With ${sales}, the estimate of the neighborhood’s price changes by about ${thousands(spread)} from one draw to the next, and stays right on average.`);
  const side = bias < 0 ? tr("plus bas", "lower") : tr("plus haut", "higher");
  return tr(
    `Avec ${sales}, rapprochée de la moyenne générale, l’estimation ne change plus que de ${thousands(spread)} d’un tirage à l’autre, mais elle penche : le quartier paraît ${thousands(Math.abs(bias))} ${side} qu’il n’est.`,
    `With ${sales}, pulled toward the overall average, the estimate changes by only ${thousands(spread)} from one draw to the next, but it leans: the neighborhood looks ${thousands(Math.abs(bias))} ${side} than it is.`,
  );
}

/** What the mean price of a commune, written as the only column, did to the error. */
export function leakReading({ scheme, train, test, baseline }: { scheme: EncodingTarget; train: number; test: number; baseline: number }): string {
  const share = percentOf(test / baseline);
  if (scheme === "naive") {
    return tr(
      `La moyenne de la commune contient la vente qu’elle décrit : l’erreur tombe à ${thousands(train)} sur les ventes vues, puis remonte à ${thousands(test)} sur des ventes nouvelles, soit ${share} de celle d’une réponse constante (${thousands(baseline)}).`,
      `The commune’s average contains the sale it describes: the error drops to ${thousands(train)} on the sales seen, then climbs back to ${thousands(test)} on new sales, or ${share} of that of a constant answer (${thousands(baseline)}).`,
    );
  }
  if (scheme === "folds") {
    return tr(
      `La moyenne vient des autres parts des ventes : l’erreur sur les ventes vues (${thousands(train)}) reste proche de celle sur des ventes nouvelles (${thousands(test)}), soit ${share} de la réponse constante.`,
      `The average comes from the other folds of the sales: the error on the sales seen (${thousands(train)}) stays close to that on new sales (${thousands(test)}), or ${share} of the constant answer.`,
    );
  }
  return tr(
    `Rapprochée de la moyenne générale, la moyenne compte moins la vente elle-même : l’écart entre ${thousands(train)} et ${thousands(test)} se réduit, sans disparaître. Sur des ventes nouvelles, ${share} de la réponse constante.`,
    `Pulled toward the overall average, the average counts the sale itself less: the gap between ${thousands(train)} and ${thousands(test)} narrows, without disappearing. On new sales, ${share} of the constant answer.`,
  );
}


// ---- Gaussian mixtures: soft shares, the number of components, a component on one point ----

const share = (v: number) => percentOf(v);

/** Where the fit stands: the E step, the M step, or arrived. */
export function stepReading({ phase, loglik, unsure, finished, top }: { phase: "start" | "expect" | "maximise"; loglik: number | null; unsure: number; finished: boolean; top: number }): string {
  const shared = tr(
    unsure === 0 ? "aucun point n’est partagé" : unsure === 1 ? "un point est partagé" : `${unsure} points sont partagés`,
    unsure === 0 ? "no point is shared" : unsure === 1 ? "one point is shared" : `${unsure} points are shared`,
  );
  if (phase === "start") return tr("Les composantes sont posées, rondes et de même poids. Aucun point n’a encore reçu sa part : appuyez sur Lecture.", "The components are set down, round and of equal weight. No point has received its share yet: press Play.");
  if (finished && loglik !== null) {
    if (loglik < top - 1) return tr(`L’algorithme s’est arrêté à une log-vraisemblance de ${num(loglik, 1)}, sur un ajustement moins bon que les ${num(top, 1)} du meilleur de dix départs : il est monté jusqu’au sommet le plus proche de son départ, et pas plus haut.`, `The algorithm stopped at a log-likelihood of ${num(loglik, 1)}, on a fit worse than the ${num(top, 1)} of the best of ten starts: it climbed to the peak nearest its start, and no higher.`);
    return tr(`L’algorithme s’est arrêté : la log-vraisemblance (${num(loglik, 1)}) ne monte plus, et ${shared}.`, `The algorithm stopped: the log-likelihood (${num(loglik, 1)}) no longer rises, and ${shared}.`);
  }
  if (phase === "expect") return tr(`Chaque point reçoit une part de chaque composante, jamais un tout ou rien : ${shared}, aucune composante n’en ayant 90 %.`, `Each point receives a share of each component, never all or nothing: ${shared}, no component having 90% of any point.`);
  return tr("Chaque composante est refaite avec ses parts : son poids est la somme de ses parts, son centre leur moyenne, sa forme leur dispersion.", "Each component is redone with its shares: its weight is the sum of its shares, its center their average, its shape their spread.");
}

/** A mixture against k-means on one shape of cloud. */
export function blendReading({ shape, kind, mixture, kmeans, unsure }: { shape: "mixed" | "long" | "unequal"; kind: "spherical" | "diagonal" | "full"; mixture: number; kmeans: number; unsure: number }): string {
  if (shape === "long") {
    if (kind === "spherical") return tr(`Avec des composantes rondes, le mélange coupe lui aussi les bandes en travers : ${share(mixture)} des points bien rangés, comme k-means (${share(kmeans)}).`, `With round components, the mixture also cuts the bands across: ${share(mixture)} of the points correctly assigned, like k-means (${share(kmeans)}).`);
    return tr(`Avec une forme par composante, chaque bande est une composante : ${share(mixture)} des points bien rangés, contre ${share(kmeans)} pour k-means, qui coupe les bandes en travers.`, `With a shape per component, each band is a component: ${share(mixture)} of the points correctly assigned, against ${share(kmeans)} for k-means, which cuts the bands across.`);
  }
  if (shape === "unequal") return tr(`Une composante peut être petite et serrée, l’autre large et lourde : ${share(mixture)} des points bien rangés, contre ${share(kmeans)} pour k-means, dont la frontière à mi-chemin des centres mord sur le grand groupe.`, `One component can be small and tight, the other wide and heavy: ${share(mixture)} of the points correctly assigned, against ${share(kmeans)} for k-means, whose boundary halfway between the centers bites into the large group.`);
  const against = mixture - kmeans < 0.005 ? tr(`autant que k-means (${share(kmeans)})`, `the same as k-means (${share(kmeans)})`) : tr(`contre ${share(kmeans)} pour k-means`, `against ${share(kmeans)} for k-means`);
  return tr(
    `Trois groupes de formes et de tailles différentes, deux qui se touchent : ${share(mixture)} des points bien rangés, ${against}. Au contact, le mélange ne tranche pas : ${unsure === 0 ? "aucun point" : unsure === 1 ? "un point reste" : `${unsure} points restent`} partagé${unsure > 1 ? "s" : ""} entre deux composantes.`,
    `Three groups of different shapes and sizes, two of them touching: ${share(mixture)} of the points correctly assigned, ${against}. Where they touch, the mixture doesn’t decide: ${unsure === 0 ? "no point stays" : unsure === 1 ? "one point stays" : `${unsure} points stay`} shared between two components.`,
  );
}

/** The likelihood, which only rises with k, against BIC, which turns round. */
export function criterionReading({ k, best, loglik, bic, bestBic }: { k: number; best: number; loglik: number; bic: number; bestBic: number }): string {
  if (k === best) return tr(`Avec ${k} composantes, BIC est à son plus bas (${num(bic, 0)}) : une composante de plus gagnerait moins de vraisemblance que ses paramètres ne coûtent.`, `With ${plural(k, "component", "components")}, BIC is at its lowest (${num(bic, 0)}): one more component would gain less likelihood than its parameters cost.`);
  if (k < best) return tr(`Avec ${k} composante${k > 1 ? "s" : ""}, des groupes sont fondus en un : BIC (${num(bic, 0)}) est plus haut que son minimum (${num(bestBic, 0)}, à ${best} composantes).`, `With ${plural(k, "component", "components")}, some groups are merged into one: BIC (${num(bic, 0)}) is higher than its minimum (${num(bestBic, 0)}, at ${plural(best, "component", "components")}).`);
  return tr(
    `Avec ${k} composantes, la log-vraisemblance (${num(loglik, 1)}) est plus haute qu’avec ${best}, comme elle l’est toujours quand on ajoute des composantes ; BIC (${num(bic, 0)}) remonte, parce que chacune coûte 5 paramètres.`,
    `With ${plural(k, "component", "components")}, the log-likelihood (${num(loglik, 1)}) is higher than with ${best}, as it always is when you add components; BIC (${num(bic, 0)}) goes back up, because each one costs 5 parameters.`,
  );
}

/** A component that has shrunk onto the stray point, or not. `floor` is already written. */
export function collapseReading({ stuck, narrow, floor, found, loglik }: { stuck: number; narrow: number; floor: string; found: number; loglik: number }): string {
  if (stuck > 0) return tr(`Une composante est posée sur l’observation isolée : son écart-type tombe à ${thousandths(narrow)}, la densité en ce point devient énorme et la log-vraisemblance monte à ${num(loglik, 1)}, pour une composante qui ne décrit rien.`, `A component sits on the isolated observation: its standard deviation drops to ${thousandths(narrow)}, the density at that point becomes enormous and the log-likelihood climbs to ${num(loglik, 1)}, for a component that describes nothing.`);
  if (found >= 0.97) return tr(`Avec ${floor} ajouté aux variances, la composante de l’observation isolée garde une largeur de ${thousandths(narrow)} : rien ne s’effondre et les deux groupes restent distincts.`, `With ${floor} added to the variances, the isolated observation’s component keeps a width of ${thousandths(narrow)}: nothing collapses and the two groups stay distinct.`);
  return tr(`Avec ${floor} ajouté aux variances, plus rien ne s’effondre, mais les vrais groupes en sont élargis : ${share(found)} des points bien rangés.`, `With ${floor} added to the variances, nothing collapses anymore, but the real groups are widened by it: ${share(found)} of the points correctly assigned.`);
}


// ---- What a model is: a rule with knobs, set by hand or by the computer, judged on what it has not seen ----

const rentRange = tr(`${SIZES[0]} à ${SIZES[1]} m²`, `${SIZES[0]} to ${SIZES[1]} m²`);

/** A line whose two knobs the reader sets, against the best setting. */
export function handReading({ error, best, shown, found }: { error: number; best: number; shown: boolean; found: { slope: number; start: number } }): string {
  const gap = (error / best - 1) * 100;
  const head = gap <= 2
    ? tr(`Votre règle est à peu près aussi bonne que le meilleur réglage : ${euros(error)} d’erreur moyenne sur les 14 logements, contre ${euros(best)}.`, `Your rule is about as good as the best setting: ${euros(error)} of average error on the 14 apartments, against ${euros(best)}.`)
    : gap <= 15
      ? tr(
        `Votre règle est proche du meilleur réglage : ${euros(error)} d’erreur moyenne sur les 14 logements, contre ${euros(best)}, soit ${num(gap, 0)} % de plus. Les deux boutons ne se règlent pas seuls : quand la pente monte, le départ doit baisser.`,
        `Your rule is close to the best setting: ${euros(error)} of average error on the 14 apartments, against ${euros(best)}, or ${num(gap, 0)}% more. The two knobs can’t be set on their own: when the slope goes up, the intercept has to go down.`,
      )
      : tr(
        `Votre règle se trompe de ${euros(error)} en moyenne sur les 14 logements, quand le meilleur réglage se trompe de ${euros(best)}. Monter la pente corrige les grandes surfaces mais gâte les petites : les deux boutons se règlent ensemble.`,
        `Your rule is off by ${euros(error)} on average on the 14 apartments, when the best setting is off by ${euros(best)}. Raising the slope fixes the large apartments but spoils the small ones: the two knobs have to be set together.`,
      );
  return shown
    ? tr(`${head} L’ordinateur a trouvé une pente de ${num(found.slope, 1)} € par m² et un départ de ${euros(found.start)} par un calcul, sans tâtonner.`, `${head} The computer found a slope of ${money(num(found.slope, 1))} per m² and an intercept of ${euros(found.start)} by a calculation, without trial and error.`)
    : head;
}

/** One family of rules, its knobs found by the computer: its error on the flats seen and on new ones. */
export function familyReading({ degree, train, fresh, line, noise }: { degree: RuleDegree; train: number; fresh: number; line: number; noise: number }): string {
  if (degree === 0) return tr(`Une constante n’a qu’un bouton, la hauteur : sa meilleure valeur est la moyenne des loyers vus. La règle ignore la surface, et se trompe de ${euros(fresh)} sur des logements nouveaux, quand le hasard seul en coûte ${euros(noise)}.`, `A constant has just one knob, the height: its best value is the average of the rents seen. The rule ignores the size, and is off by ${euros(fresh)} on new apartments, when chance alone costs ${euros(noise)}.`);
  if (degree === 1) return tr(`Une droite a deux boutons, la pente et le départ, que l’ordinateur trouve en minimisant l’erreur : ${euros(fresh)} sur des logements nouveaux, ${fresh <= 1.15 * noise ? "tout près des" : "au-dessus des"} ${euros(noise)} que le hasard coûte quoi que l’on fasse.`, `A line has two knobs, the slope and the intercept, which the computer finds by minimizing the error: ${euros(fresh)} on new apartments, ${fresh <= 1.15 * noise ? "very close to" : "above"} the ${euros(noise)} that chance costs whatever you do.`);
  if (degree === 2) return tr(`Une parabole a trois boutons : la courbe peut se plier une fois. ${euros(train)} d’erreur sur les logements vus, ${euros(fresh)} sur des logements nouveaux${fresh >= line * 0.98 ? ", pas mieux que la droite : un bouton de plus n’apporte rien ici" : ", mieux que la droite"}.`, `A parabola has three knobs: the curve can bend once. ${euros(train)} of error on the apartments seen, ${euros(fresh)} on new apartments${fresh >= line * 0.98 ? ", no better than the line: one more knob adds nothing here" : ", better than the line"}.`);
  return tr(`Huit boutons pour quatorze logements : la courbe passe presque par chaque point, ${euros(train)} d’erreur sur eux, mais ${euros(fresh)} sur des logements nouveaux${fresh > line ? `, plus que la droite (${euros(line)})` : ""}. Plus de boutons, c’est plus de liberté, pas plus de vérité.`, `Eight knobs for fourteen apartments: the curve passes almost through every point, ${euros(train)} of error on them, but ${euros(fresh)} on new apartments${fresh > line ? `, more than the line (${euros(line)})` : ""}. More knobs mean more freedom, not more truth.`);
}

/** What a rule says of a flat of a given surface, against what such flats rent for. */
export function predictReading({ degree, size, said, real }: { degree: RuleDegree; size: number; said: number; real: number }): string {
  const place = size < SIZES[0] ? tr("en dessous", "below") : size > SIZES[1] ? tr("au-delà", "beyond") : tr("dedans", "within");
  const inside = size >= SIZES[0] && size <= SIZES[1];
  if (degree === 0) return tr(`Une constante répond ${euros(said)} à toute surface : ${size} m² ou 30 m², c’est pareil. Un logement de ${size} m² se loue ${euros(real)} en moyenne.`, `A constant answers ${euros(said)} for any size: ${size} m² or 30 m², it makes no difference. An apartment of ${size} m² rents for ${euros(real)} on average.`);
  if (inside) return tr(`Dans les surfaces vues (${rentRange}), la règle annonce ${euros(said)} pour ${size} m², quand un tel logement se loue ${euros(real)} en moyenne : ${missedBy(said, real)} d’écart.`, `Within the sizes seen (${rentRange}), the rule says ${euros(said)} for ${size} m², when such an apartment rents for ${euros(real)} on average: ${missedBy(said, real)} off.`);
  return tr(`${size} m² est ${place} des surfaces vues (${rentRange}) : la règle annonce ${euros(said)}, quand un tel logement se loue ${euros(real)} en moyenne, ${missedBy(said, real)} d’écart. Elle prolonge ce qu’elle a appris, sans rien qui l’y autorise.`, `${size} m² is ${place} the sizes seen (${rentRange}): the rule says ${euros(said)}, when such an apartment rents for ${euros(real)} on average, ${missedBy(said, real)} off. It extends what it has learned, with nothing to justify it.`);
}

/** A rule against the simplest answer, which is always the mean rent. */
export function baselineReading({ input, fresh, baseline, train }: { input: RuleInput; fresh: number; baseline: number; train: number }): string {
  const share = percentOf(fresh / baseline);
  if (input === "size") {
    if (fresh >= 0.9 * baseline) return tr(`La surface n’aide presque pas ici : ${euros(fresh)} d’erreur sur des logements nouveaux, ${share} de celle de la réponse la plus simple (${euros(baseline)}). Tant le hasard des loyers est grand.`, `Size barely helps here: ${euros(fresh)} of error on new apartments, ${share} of that of the simplest answer (${euros(baseline)}). That is how large the chance element in rents is.`);
    return tr(`Avec la surface, la règle se trompe de ${euros(fresh)} sur des logements nouveaux, soit ${share} de l’erreur de la réponse la plus simple (${euros(baseline)}) : ce qu’elle gagne sur elle est ce qui la justifie.`, `With size, the rule is off by ${euros(fresh)} on new apartments, or ${share} of the error of the simplest answer (${euros(baseline)}): what it gains over that answer is what justifies it.`);
  }
  if (fresh > 1.02 * baseline) return tr(`Le numéro de la rue ne dit rien du loyer, et la règle s’y accroche : ${euros(train)} d’erreur sur les logements vus, mais ${euros(fresh)} sur des logements nouveaux, ${share} de l’erreur de la réponse la plus simple (${euros(baseline)}). Pire que ne rien faire.`, `The street number says nothing about the rent, and the rule clings to it: ${euros(train)} of error on the apartments seen, but ${euros(fresh)} on new apartments, ${share} of the error of the simplest answer (${euros(baseline)}). Worse than doing nothing.`);
  return tr(`Le numéro de la rue ne dit rien du loyer : la règle fait ${euros(fresh)} sur des logements nouveaux, ${share} de l’erreur de la réponse la plus simple (${euros(baseline)}). Elle n’a rien gagné : un modèle ne vaut que ce qu’il gagne sur elle.`, `The street number says nothing about the rent: the rule gets ${euros(fresh)} on new apartments, ${share} of the error of the simplest answer (${euros(baseline)}). It has gained nothing: a model is only worth what it gains over that answer.`);
}
