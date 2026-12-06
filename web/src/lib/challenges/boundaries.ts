import { repaired, type Challenge } from "../challenge";
import {
  BEND_EDGE, bestError, curved, DEPTH, FAR_CLIENT, stairs, testRows, unseen, type Axes, type Curve, type Model,
} from "../demos/boundaries";
import { num, percentOf } from "../format";
import { LOCALE, tr } from "../i18n";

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

const percent = (v: number) => percentOf(v, 1);
const COEFFICIENTS: Record<Curve, number> = { plain: 3, product: 4, squares: 5 };

const NOT_CLOSED: Record<Curve, string> = {
  plain: tr("avec les deux colonnes telles quelles, sa frontière ne peut être qu’une droite, et aucune droite n’isole un disque.",
    "with the two columns as they are, its boundary can only be a straight line, and no straight line isolates a disk."),
  product: tr("avec leur produit, elle ne prévoit toujours aucun défaut : un cercle s’écrit avec des carrés, pas avec un produit.",
    "with their product, it still predicts no default: a circle is written with squares, not with a product."),
  squares: "",
};

const curve: BoundaryChallenge = {
  id: "curve",
  name: tr("Une droite devant un disque", "A straight line facing a disk"),
  goal: tr(`Faites tomber son erreur sous ${Math.round(CURVE_TARGET * 100)} %, sans changer de modèle.`, `Bring its error below ${percentOf(CURVE_TARGET)}, without changing the model.`),
  broken: BASE,
  story: () => {
    const found = curved(BASE.columns);
    const size = testRows("disk").length.toLocaleString(LOCALE);
    return tr(`Les défauts forment un disque. La régression logistique n’en prévoit aucun : elle se trompe sur ${percent(found.error)} des ${size} clients de test, c’est-à-dire sur tous les défauts, quand la vraie règle ne se trompe que sur ${percent(bestError("disk"))}.`,
      `The defaults form a disk. Logistic regression predicts none of them: it is wrong on ${percent(found.error)} of the ${size} test clients, that is on every default, while the true rule is wrong on only ${percent(bestError("disk"))}.`);
  },
  judge: (k) => {
    const found = curved(k.columns);
    const met = found.error < CURVE_TARGET;
    return {
      measure: [tr("Erreur de la régression logistique", "Logistic regression error"), percent(found.error)],
      figures: [[tr("La vraie règle", "The true rule"), percent(bestError("disk"))], [tr("Coefficients ajustés", "Fitted coefficients"), String(COEFFICIENTS[k.columns])]],
      repaired: met,
      status: repaired(met, tr("avec les carrés, un cercle s’écrit comme une somme : la régression reste linéaire dans ses coefficients, et sa frontière se referme.", "with the squares, a circle is written as a sum: the regression stays linear in its coefficients, and its boundary closes up."), NOT_CLOSED[k.columns]),
    };
  },
};

const staircase: BoundaryChallenge = {
  id: "stairs",
  name: tr("Un escalier sur une diagonale", "A staircase on a diagonal"),
  goal: tr(`Faites tomber l’erreur de l’arbre sous ${Math.round(STAIRS_TARGET * 100)} %.`, `Bring the tree’s error below ${percentOf(STAIRS_TARGET)}.`),
  broken: BASE,
  story: () => {
    const size = testRows("diagonal").length.toLocaleString(LOCALE);
    return tr(`Les défauts sont au-dessus de la diagonale x₂ = x₁. Un arbre de profondeur ${BASE.depth} y découpe des marches et se trompe sur ${percent(stairs(BASE.axes, BASE.depth).error)} des ${size} clients de test, quand la vraie règle ne se trompe que sur ${percent(bestError("diagonal"))}.`,
      `The defaults lie above the diagonal x₂ = x₁. A tree of depth ${BASE.depth} cuts steps into it and is wrong on ${percent(stairs(BASE.axes, BASE.depth).error)} of the ${size} test clients, while the true rule is wrong on only ${percent(bestError("diagonal"))}.`);
  },
  judge: (k) => {
    const found = stairs(k.axes, k.depth);
    const met = found.error < STAIRS_TARGET;
    const asked = tr(k.depth === 1 ? "à 1 question au plus" : `à ${k.depth} questions de suite au plus`, k.depth === 1 ? "with at most 1 question" : `with at most ${k.depth} questions in a row`);
    return {
      measure: [tr("Erreur de l’arbre", "Tree error"), percent(found.error)],
      figures: [[tr("La vraie règle", "The true rule"), percent(bestError("diagonal"))], [tr("Profondeur permise", "Depth allowed"), String(k.depth)]],
      repaired: met,
      status: repaired(met, tr("avec la différence x₂ − x₁ parmi les colonnes, la diagonale devient une seule question : « la différence est-elle positive ? »", "with the difference x₂ − x₁ among the columns, the diagonal becomes a single question: “is the difference positive?”"),
        tr(`${asked}, la frontière reste faite de traits parallèles aux axes : une diagonale n’en est pas un.`, `${asked}, the boundary stays made of lines parallel to the axes: a diagonal is not one.`)),
    };
  },
};

const neverSeen: BoundaryChallenge = {
  id: "unseen",
  name: tr("Sûr de lui, là où il n’a rien vu", "Sure of itself, where it has seen nothing"),
  goal: tr(`Faites passer l’erreur sous ${Math.round(FAR_TARGET * 100)} % dans la zone nouvelle, sans dépasser ${Math.round(NEAR_TARGET * 100)} % dans l’ancienne.`, `Bring the error below ${percentOf(FAR_TARGET)} in the new zone, without going over ${percentOf(NEAR_TARGET)} in the old one.`),
  broken: BASE,
  story: () => {
    const found = unseen(BASE.model, BASE.collected);
    return tr(`Aucun client d’entraînement au-delà de x₁ = ${num(BEND_EDGE, 2)}. La régression logistique y annonce ${percent(found.said!)} de risque pour un client à x₁ = ${num(FAR_CLIENT[0], 1)}, dont le risque réel est de ${percent(found.truth)} : au-delà de ${num(BEND_EDGE, 2)}, elle se trompe sur ${percent(found.far)} des clients de test.`,
      `No training client beyond x₁ = ${num(BEND_EDGE, 2)}. Logistic regression announces a ${percent(found.said!)} risk there for a client at x₁ = ${num(FAR_CLIENT[0], 1)}, whose real risk is ${percent(found.truth)}: beyond ${num(BEND_EDGE, 2)}, it is wrong on ${percent(found.far)} of the test clients.`);
  },
  judge: (k) => {
    const found = unseen(k.model, k.collected);
    const farMet = found.far < FAR_TARGET;
    const nearMet = found.near < NEAR_TARGET;
    // Without a client from beyond the edge, a good score there would be chance, not something learnt.
    const met = k.collected > 0 && farMet && nearMet;
    const notYet = k.collected === 0 ? tr("sans aucun client de là-bas, le modèle ne fait que prolonger ce qu’il a vu : il ne peut pas savoir que le risque retombe.", "with no client from out there, the model only extends what it has seen: it cannot know that the risk falls back.")
      // A line can only fit the new zone here by giving up on separating anything.
      : k.model === "line" && farMet ? tr(`la droite s’est aplatie et répond « remboursé » partout : juste dans la zone nouvelle, elle se trompe sur ${percent(found.near)} des clients de l’ancienne.`, `the line has flattened and answers “repaid” everywhere: right in the new zone, it is wrong on ${percent(found.near)} of the clients in the old one.`)
      : k.model === "line" ? tr("une droite ne peut pas monter puis redescendre : il faut un modèle dont la forme puisse suivre ce retournement.", "a straight line cannot rise and then fall: you need a model whose shape can follow that reversal.")
      : !farMet ? tr("la zone nouvelle reste mal jugée : recueillez davantage de clients là-bas, ou changez de modèle.", "the new zone is still misjudged: collect more clients out there, or change the model.")
      : tr(`la zone nouvelle est bien jugée, mais l’ancienne se dégrade, avec ${percent(found.near)} d’erreurs.`, `the new zone is judged well, but the old one gets worse, with ${percent(found.near)} errors.`);
    return {
      measure: [tr(`Erreur au-delà de x₁ = ${num(BEND_EDGE, 2)}`, `Error beyond x₁ = ${num(BEND_EDGE, 2)}`), percent(found.far)],
      figures: [
        [tr("Erreur en deçà", "Error below it"), percent(found.near)],
        [tr(`Risque annoncé au client à x₁ = ${num(FAR_CLIENT[0], 1)}`, `Risk announced for the client at x₁ = ${num(FAR_CLIENT[0], 1)}`), found.said === undefined ? tr("pas de probabilité", "no probability") : percent(found.said)],
        [tr("Son risque réel", "Their real risk"), percent(found.truth)],
      ],
      repaired: met,
      status: repaired(met, tr(`les clients recueillis là-bas montrent que le risque retombe, et ce modèle peut suivre ce retournement. Dans l’ancienne zone, il se trompe sur ${percent(found.near)} des clients, contre ${percent(unseen(k.model, 0).near)} sans eux.`, `the clients collected out there show that the risk falls back, and this model can follow that reversal. In the old zone, it is wrong on ${percent(found.near)} of the clients, against ${percent(unseen(k.model, 0).near)} without them.`), notYet),
    };
  },
};

export const BOUNDARY_CHALLENGES: BoundaryChallenge[] = [curve, staircase, neverSeen];
