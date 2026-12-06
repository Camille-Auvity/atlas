import { repaired, type Challenge } from "../challenge";
import {
  BEND_EDGE, bestError, curved, DEPTH, FAR_CLIENT, stairs, testRows, unseen, type Axes, type Curve, type Model,
} from "../demos/boundaries";
import { fr } from "../format";

// Three ways a boundary can be wrong because of the shapes it may take: a line
// that cannot close, a staircase that cannot slant, and a shape carried on
// where no client was ever seen.

export type BoundaryKnobs = { columns: Curve; axes: Axes; depth: number; model: Model; collected: number };
export type BoundaryId = "curve" | "stairs" | "unseen";
export type BoundaryChallenge = Challenge<BoundaryKnobs> & { id: BoundaryId };

const BASE: BoundaryKnobs = { columns: "plain", axes: "plain", depth: DEPTH, model: "line", collected: 0 };

// The targets are set for the clients drawn here.
export const CURVE_TARGET = 0.2;
export const STAIRS_TARGET = 0.07;
export const FAR_TARGET = 0.15;
export const NEAR_TARGET = 0.25;

const percent = (v: number) => `${fr(v * 100, 1)} %`;
const COEFFICIENTS: Record<Curve, number> = { plain: 3, product: 4, squares: 5 };

const NOT_CLOSED: Record<Curve, string> = {
  plain: "avec les deux colonnes telles quelles, sa frontière ne peut être qu’une droite, et aucune droite n’isole un disque.",
  product: "avec leur produit, elle ne prévoit toujours aucun défaut : un cercle s’écrit avec des carrés, pas avec un produit.",
  squares: "",
};

const curve: BoundaryChallenge = {
  id: "curve",
  name: "Une droite devant un disque",
  goal: `Faites tomber son erreur sous ${Math.round(CURVE_TARGET * 100)} %, sans changer de modèle.`,
  broken: BASE,
  story: () => {
    const found = curved(BASE.columns);
    return `Les défauts forment un disque. La régression logistique n’en prévoit aucun : elle se trompe sur ${percent(found.error)} des ${testRows("disk").length.toLocaleString("fr-FR")} clients de test, c’est-à-dire sur tous les défauts, quand la vraie règle ne se trompe que sur ${percent(bestError("disk"))}.`;
  },
  judge: (k) => {
    const found = curved(k.columns);
    const met = found.error < CURVE_TARGET;
    return {
      measure: ["Erreur de la régression logistique", percent(found.error)],
      figures: [["La vraie règle", percent(bestError("disk"))], ["Coefficients ajustés", String(COEFFICIENTS[k.columns])]],
      repaired: met,
      status: repaired(met, "avec les carrés, un cercle s’écrit comme une somme : la régression reste linéaire dans ses coefficients, et sa frontière se referme.", NOT_CLOSED[k.columns]),
    };
  },
};

const staircase: BoundaryChallenge = {
  id: "stairs",
  name: "Un escalier sur une diagonale",
  goal: `Faites tomber l’erreur de l’arbre sous ${Math.round(STAIRS_TARGET * 100)} %.`,
  broken: BASE,
  story: () =>
    `Les défauts sont au-dessus de la diagonale x₂ = x₁. Un arbre de profondeur ${BASE.depth} y découpe des marches et se trompe sur ${percent(stairs(BASE.axes, BASE.depth).error)} des ${testRows("diagonal").length.toLocaleString("fr-FR")} clients de test, quand la vraie règle ne se trompe que sur ${percent(bestError("diagonal"))}.`,
  judge: (k) => {
    const found = stairs(k.axes, k.depth);
    const met = found.error < STAIRS_TARGET;
    const asked = k.depth === 1 ? "à 1 question au plus" : `à ${k.depth} questions de suite au plus`;
    return {
      measure: ["Erreur de l’arbre", percent(found.error)],
      figures: [["La vraie règle", percent(bestError("diagonal"))], ["Profondeur permise", String(k.depth)]],
      repaired: met,
      status: repaired(met, "avec la différence x₂ − x₁ parmi les colonnes, la diagonale devient une seule question : « la différence est-elle positive ? »",
        `${asked}, la frontière reste faite de traits parallèles aux axes : une diagonale n’en est pas un.`),
    };
  },
};

const neverSeen: BoundaryChallenge = {
  id: "unseen",
  name: "Sûr de lui, là où il n’a rien vu",
  goal: `Faites passer l’erreur sous ${Math.round(FAR_TARGET * 100)} % dans la zone nouvelle, sans dépasser ${Math.round(NEAR_TARGET * 100)} % dans l’ancienne.`,
  broken: BASE,
  story: () => {
    const found = unseen(BASE.model, BASE.collected);
    return `Aucun client d’entraînement au-delà de x₁ = ${fr(BEND_EDGE, 2)}. La régression logistique y annonce ${percent(found.said!)} de risque pour un client à x₁ = ${fr(FAR_CLIENT[0], 1)}, dont le risque réel est de ${percent(found.truth)} : au-delà de ${fr(BEND_EDGE, 2)}, elle se trompe sur ${percent(found.far)} des clients de test.`;
  },
  judge: (k) => {
    const found = unseen(k.model, k.collected);
    const farMet = found.far < FAR_TARGET;
    const nearMet = found.near < NEAR_TARGET;
    // Without a client from beyond the edge, a good score there would be chance, not something learnt.
    const met = k.collected > 0 && farMet && nearMet;
    const notYet = k.collected === 0 ? "sans aucun client de là-bas, le modèle ne fait que prolonger ce qu’il a vu : il ne peut pas savoir que le risque retombe."
      // A line can only fit the new zone here by giving up on separating anything.
      : k.model === "line" && farMet ? `la droite s’est aplatie et répond « remboursé » partout : juste dans la zone nouvelle, elle se trompe sur ${percent(found.near)} des clients de l’ancienne.`
      : k.model === "line" ? "une droite ne peut pas monter puis redescendre : il faut un modèle dont la forme puisse suivre ce retournement."
      : !farMet ? "la zone nouvelle reste mal jugée : recueillez davantage de clients là-bas, ou changez de modèle."
      : `la zone nouvelle est bien jugée, mais l’ancienne se dégrade, avec ${percent(found.near)} d’erreurs.`;
    return {
      measure: [`Erreur au-delà de x₁ = ${fr(BEND_EDGE, 2)}`, percent(found.far)],
      figures: [
        ["Erreur en deçà", percent(found.near)],
        [`Risque annoncé au client à x₁ = ${fr(FAR_CLIENT[0], 1)}`, found.said === undefined ? "pas de probabilité" : percent(found.said)],
        ["Son risque réel", percent(found.truth)],
      ],
      repaired: met,
      status: repaired(met, `les clients recueillis là-bas montrent que le risque retombe, et ce modèle peut suivre ce retournement. Dans l’ancienne zone, il se trompe sur ${percent(found.near)} des clients, contre ${percent(unseen(k.model, 0).near)} sans eux.`, notYet),
    };
  },
};

export const BOUNDARY_CHALLENGES: BoundaryChallenge[] = [curve, staircase, neverSeen];
