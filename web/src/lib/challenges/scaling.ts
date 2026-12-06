import { repaired, type Challenge } from "../challenge";
import { batch, K, LAMBDA, LARGEST, methods, nearestError, type Source, type Unit, type Writing } from "../demos/scaling";
import { fr } from "../format";
import { UNIT_WORDS } from "../readings";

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

const percent = (v: number) => `${fr(v * 100, 1)} %`;
const grouped = (v: number) => v.toLocaleString("fr-FR");
const signed = (v: number) => `${v > 0 ? "+" : ""}${fr(v, 1)}`;

const KEPT: Record<Writing, string> = {
  raw: "en euros, le revenu pèse des milliers de fois plus que le taux d’endettement dans les distances",
  zscore: "le client hors norme gonfle l’écart-type, et les revenus ordinaires restent tassés les uns sur les autres",
  minmax: "le client hors norme fixe le maximum, et tous les autres revenus tiennent au tout début de l’axe",
  clipped: "",
};

const far: ScalingChallenge = {
  id: "far",
  name: "Un client écrase tous les autres",
  goal: `Faites revenir l’erreur des plus proches voisins sous ${Math.round(TARGET * 100)} %, en gardant ce client dans les données.`,
  broken: BASE,
  story: () =>
    `Un client de plus dans l’entraînement : il déclare ${grouped(EXTREME)} € de revenu. Les colonnes sont ramenées entre 0 et 1, et les ${K} plus proches voisins se trompent sur ${percent(nearestError(BASE.writing, EXTREME))} des clients de test, contre ${percent(nearestError(BASE.writing, 0))} avant son arrivée.`,
  judge: (k) => {
    const error = nearestError(k.writing, EXTREME);
    const met = error < TARGET;
    return {
      measure: [`Erreur des ${K} plus proches voisins`, percent(error)],
      figures: [["Sans ce client, même écriture", percent(nearestError(k.writing, 0))]],
      repaired: met,
      status: repaired(met, "rogné au repère des 99 %, le client hors norme ne compte plus que comme un revenu élevé, et les autres retrouvent leur place ; au-delà, tous les revenus se lisent pareil.", `${KEPT[k.writing]}.`),
    };
  },
};

const unit: ScalingChallenge = {
  id: "unit",
  name: "La pénalité dépend de l’unité",
  goal: `Faites que la réponse de la régression ridge ne dépende plus de l’unité choisie pour le revenu, sans retirer la pénalité (λ = ${LAMBDA}).`,
  broken: BASE,
  story: () => {
    const found = methods(BASE.unit, BASE.standard);
    return `Le revenu est écrit en ${UNIT_WORDS[BASE.unit]}. La régression ridge se trompe sur ${percent(found.errors.ridge)} des clients de test, autant que si elle ne prévoyait aucun défaut. La même droite sans pénalité se trompe sur ${percent(found.errors.ols)}.`;
  },
  judge: (k) => {
    const found = methods(k.unit, k.standard);
    // Only standardising holds in every unit: a unit that happens to do less harm is no repair.
    const met = k.standard;
    const crushed = k.unit === 1_000_000
      ? "en millions d’euros, le revenu tient en de petits nombres ; il lui faudrait un grand coefficient, que la pénalité écrase, comme celui de l’endettement."
      : `en ${UNIT_WORDS[k.unit]}, le poids du revenu passe, mais la pénalité écrase celui de l’endettement, écrit entre 0 et 1.`;
    return {
      measure: ["Erreur de la régression ridge", percent(found.errors.ridge)],
      figures: [
        ["Sans pénalité", percent(found.errors.ols)],
        ["Points de risque pour 10 000 € de revenu en plus", signed(found.ridge[0] * 100)],
        ["Points de risque pour 10 points d’endettement en plus", signed(found.ridge[1] * 100)],
      ],
      repaired: met,
      status: repaired(met, "chaque colonne est comptée en écarts-types, la pénalité pèse pareil sur les deux, et l’unité n’a plus aucun effet.", crushed),
    };
  },
};

const arriving: ScalingChallenge = {
  id: "batch",
  name: "Les nouveaux, mesurés à leur propre aune",
  goal: "Faites que la part de défauts annoncée pour les nouveaux clients suive leur endettement.",
  broken: BASE,
  story: () => {
    const found = batch(RISE, ARRIVING, BASE.source);
    return `${ARRIVING} nouveaux clients arrivent, tous plus endettés de ${Math.round(RISE * 100)} points. On les écrit avec leur propre moyenne et leur propre écart-type : le modèle leur annonce ${percent(found.announced)} de défauts, pour un risque réel de ${percent(found.real)}.`;
  },
  judge: (k) => {
    const found = batch(RISE, ARRIVING, k.source);
    const met = k.source === "train";
    const notYet = k.source === "own"
      ? "centrés sur eux-mêmes, les nouveaux clients paraissent aussi peu endettés que ceux de l’entraînement."
      : `mêlés à l’entraînement, ils déplacent la moyenne vers eux et effacent une partie de la hausse, avec ${percent(found.announced)} annoncés.`;
    return {
      measure: ["Défauts annoncés pour le lot", percent(found.announced)],
      figures: [["Risque réel moyen (simulé)", percent(found.real)], ["Défauts observés dans le lot", percent(found.observed)]],
      repaired: met,
      status: repaired(met, "appliqués tels quels, les nombres de l’entraînement, qui font partie du modèle, laissent voir la hausse.", notYet),
    };
  },
};

export const SCALING_CHALLENGES: ScalingChallenge[] = [far, unit, arriving];
