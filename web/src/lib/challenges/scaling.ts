import { repaired, type Challenge } from "../challenge";
import { batch, K, LAMBDA, LARGEST, methods, nearestError, type Source, type Unit, type Writing } from "../demos/scaling";
import { money, num, percentOf } from "../format";
import { UNIT_WORDS } from "../readings";
import { LOCALE, tr } from "../i18n";

// Three ways of being misled by the way a column is written: one client who
// takes the whole axis, a penalty that depends on the unit, and new clients
// measured by their own yardstick.

export type ScalingKnobs = { writing: Writing; unit: Unit; standard: boolean; source: Source };
export type ScalingId = "far" | "unit" | "batch";
export type ScalingChallenge = Challenge<ScalingKnobs> & { id: ScalingId };

const BASE: ScalingKnobs = { writing: "minmax", unit: 1_000_000, standard: false, source: "own" };

/** The income of the client the first challenge adds. */
export const EXTREME = 10_000_000;
/** The first challenge is repaired when the neighbours err less than this; set for the clients drawn here. */
export const TARGET = 0.19;
/** How much more indebted the new clients of the third challenge are, and how many they are. */
export const RISE = 0.1;
export const ARRIVING = LARGEST;

const percent = (v: number) => percentOf(v, 1);
const grouped = (v: number) => v.toLocaleString(LOCALE);
const signed = (v: number) => `${v > 0 ? "+" : ""}${num(v, 1)}`;

const KEPT: Record<Writing, string> = {
  raw: tr("en euros, le revenu pèse des milliers de fois plus que le taux d’endettement dans les distances", "in euros, income weighs thousands of times more than the debt ratio in the distances"),
  zscore: tr("le client hors norme gonfle l’écart-type, et les revenus ordinaires restent tassés les uns sur les autres", "the outlier client inflates the standard deviation, and ordinary incomes stay squeezed together"),
  minmax: tr("le client hors norme fixe le maximum, et tous les autres revenus tiennent au tout début de l’axe", "the outlier client sets the maximum, and all the other incomes fit at the very start of the axis"),
  clipped: "",
};

const far: ScalingChallenge = {
  id: "far",
  name: tr("Un client écrase tous les autres", "One client crushes all the others"),
  goal: tr(`Faites revenir l’erreur des plus proches voisins sous ${percentOf(TARGET)}, en gardant ce client dans les données.`, `Bring the error of the nearest neighbors back under ${percentOf(TARGET)}, keeping this client in the data.`),
  broken: BASE,
  story: () =>
    tr(
      `Un client de plus dans l’entraînement : il déclare ${money(grouped(EXTREME))} de revenu. Les colonnes sont ramenées entre 0 et 1, et les ${K} plus proches voisins se trompent sur ${percent(nearestError(BASE.writing, EXTREME))} des clients de test, contre ${percent(nearestError(BASE.writing, 0))} avant son arrivée.`,
      `One more client in the training set: they report an income of ${money(grouped(EXTREME))}. The columns are scaled between 0 and 1, and the ${K} nearest neighbors are wrong on ${percent(nearestError(BASE.writing, EXTREME))} of the test clients, against ${percent(nearestError(BASE.writing, 0))} before they arrived.`,
    ),
  judge: (k) => {
    const error = nearestError(k.writing, EXTREME);
    const met = error < TARGET;
    return {
      measure: [tr(`Erreur des ${K} plus proches voisins`, `Error of the ${K} nearest neighbors`), percent(error)],
      figures: [[tr("Sans ce client, même écriture", "Without this client, same writing"), percent(nearestError(k.writing, 0))]],
      repaired: met,
      status: repaired(met,
        tr("rogné au repère des 99 %, le client hors norme ne compte plus que comme un revenu élevé, et les autres retrouvent leur place ; au-delà, tous les revenus se lisent pareil.", "clipped at the 99% mark, the outlier client counts only as a high income, and the others find their place again; beyond it, all incomes read the same."),
        `${KEPT[k.writing]}.`),
    };
  },
};

const unit: ScalingChallenge = {
  id: "unit",
  name: tr("La pénalité dépend de l’unité", "The penalty depends on the unit"),
  goal: tr(`Faites que la réponse de la régression ridge ne dépende plus de l’unité choisie pour le revenu, sans retirer la pénalité (λ = ${LAMBDA}).`, `Make the answer of ridge regression no longer depend on the unit chosen for income, without removing the penalty (λ = ${LAMBDA}).`),
  broken: BASE,
  story: () => {
    const found = methods(BASE.unit, BASE.standard);
    return tr(
      `Le revenu est écrit en ${UNIT_WORDS[BASE.unit]}. La régression ridge se trompe sur ${percent(found.errors.ridge)} des clients de test, autant que si elle ne prévoyait aucun défaut. La même droite sans pénalité se trompe sur ${percent(found.errors.ols)}.`,
      `Income is written in ${UNIT_WORDS[BASE.unit]}. Ridge regression is wrong on ${percent(found.errors.ridge)} of the test clients, as many as if it never predicted a default. The same line without a penalty is wrong on ${percent(found.errors.ols)}.`,
    );
  },
  judge: (k) => {
    const found = methods(k.unit, k.standard);
    // Only standardising holds in every unit: a unit that happens to do less harm is no repair.
    const met = k.standard;
    const crushed = k.unit === 1_000_000
      ? tr("en millions d’euros, le revenu tient en de petits nombres ; il lui faudrait un grand coefficient, que la pénalité écrase, comme celui de l’endettement.", "in millions of euros, income fits in small numbers; it would need a large coefficient, which the penalty crushes, like the debt ratio’s.")
      : tr(`en ${UNIT_WORDS[k.unit]}, le poids du revenu passe, mais la pénalité écrase celui de l’endettement, écrit entre 0 et 1.`, `in ${UNIT_WORDS[k.unit]}, income’s weight gets through, but the penalty crushes the debt ratio’s, written between 0 and 1.`);
    return {
      measure: [tr("Erreur de la régression ridge", "Error of ridge regression"), percent(found.errors.ridge)],
      figures: [
        [tr("Sans pénalité", "Without a penalty"), percent(found.errors.ols)],
        [tr("Points de risque pour 10 000 € de revenu en plus", "Risk points for €10,000 more income"), signed(found.ridge[0] * 100)],
        [tr("Points de risque pour 10 points d’endettement en plus", "Risk points for 10 more points of debt ratio"), signed(found.ridge[1] * 100)],
      ],
      repaired: met,
      status: repaired(met, tr("chaque colonne est comptée en écarts-types, la pénalité pèse pareil sur les deux, et l’unité n’a plus aucun effet.", "each column is counted in standard deviations, the penalty weighs the same on both, and the unit no longer has any effect."), crushed),
    };
  },
};

const arriving: ScalingChallenge = {
  id: "batch",
  name: tr("Les nouveaux, mesurés à leur propre aune", "The new ones, measured by their own yardstick"),
  goal: tr("Faites que la part de défauts annoncée pour les nouveaux clients suive leur endettement.", "Make the share of defaults announced for the new clients follow their debt ratio."),
  broken: BASE,
  story: () => {
    const found = batch(RISE, ARRIVING, BASE.source);
    return tr(
      `${ARRIVING} nouveaux clients arrivent, tous plus endettés de ${Math.round(RISE * 100)} points. On les écrit avec leur propre moyenne et leur propre écart-type : le modèle leur annonce ${percent(found.announced)} de défauts, pour un risque réel de ${percent(found.real)}.`,
      `${ARRIVING} new clients arrive, all more indebted by ${Math.round(RISE * 100)} points. They are written with their own mean and their own standard deviation: the model announces ${percent(found.announced)} defaults for them, for a real risk of ${percent(found.real)}.`,
    );
  },
  judge: (k) => {
    const found = batch(RISE, ARRIVING, k.source);
    const met = k.source === "train";
    const notYet = k.source === "own"
      ? tr("centrés sur eux-mêmes, les nouveaux clients paraissent aussi peu endettés que ceux de l’entraînement.", "centered on themselves, the new clients look as little indebted as those of the training set.")
      : tr(`mêlés à l’entraînement, ils déplacent la moyenne vers eux et effacent une partie de la hausse, avec ${percent(found.announced)} annoncés.`, `mixed into the training set, they pull the mean toward themselves and erase part of the rise, with ${percent(found.announced)} announced.`);
    return {
      measure: [tr("Défauts annoncés pour le lot", "Defaults announced for the batch"), percent(found.announced)],
      figures: [[tr("Risque réel moyen (simulé)", "Average real risk (simulated)"), percent(found.real)], [tr("Défauts observés dans le lot", "Defaults observed in the batch"), percent(found.observed)]],
      repaired: met,
      status: repaired(met, tr("appliqués tels quels, les nombres de l’entraînement, qui font partie du modèle, laissent voir la hausse.", "applied as they are, the training numbers, which are part of the model, let the rise show."), notYet),
    };
  },
};

export const SCALING_CHALLENGES: ScalingChallenge[] = [far, unit, arriving];
