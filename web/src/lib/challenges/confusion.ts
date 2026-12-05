import { repaired, type Challenge } from "../challenge";
import { columnShare, COURSE_MATRIX, groups, PRINTED, read, rowShare, topError, weighted, type DigitReading, type Layout, type View } from "../demos/confusion";
import { countsAt, rates } from "../demos/roc";
import { fr } from "../format";

// Three ways of being misled by a confusion matrix: reading its cells in the
// wrong order, letting the largest class draw the eye, and giving two groups one
// threshold.

export type ConfusionKnobs = { layout: Layout; view: View; times: number; thresholdB: number };
export type ConfusionId = "order" | "darkest" | "shared";
export type ConfusionChallenge = Challenge<ConfusionKnobs> & { id: ConfusionId };

const BASE: ConfusionKnobs = { layout: "slide", view: "count", times: 10, thresholdB: 0.3 };

/** The threshold above which a client of group A is refused in the third challenge; B starts with the same. */
export const THRESHOLD_A = 0.3;
/** The digit that the second challenge makes more frequent, and how many times more at most. */
export const HEAVY = 7;
export const TIMES = { min: 1, max: 10 };
/** The third challenge is repaired when the shares of defaults missed are this close. */
const CLOSE = 0.03;

const percent = (v: number) => `${fr(v * 100, 1)} %`;
const grouped = (v: number) => v.toLocaleString("fr-FR");
const DEFAULTS = COURSE_MATRIX.tp + COURSE_MATRIX.fn;

const order: ConfusionChallenge = {
  id: "order",
  name: "La matrice lue à l’envers",
  goal: "Retrouvez le rappel du modèle : lisez les quatre nombres de façon que le compte des défauts tombe juste.",
  broken: BASE,
  story: () =>
    `Un script scikit-learn affiche [[${PRINTED[0]}, ${PRINTED[1]}], [${PRINTED[2]}, ${PRINTED[3]}]] pour les ${grouped(9000)} clients de test du cours, dont ${grouped(DEFAULTS)} ont fait défaut. Le rapport lit les cases comme sur la diapositive, les défauts détectés en haut à gauche, et annonce un rappel de ${percent(rates(read(BASE.layout)).recall)}.`,
  judge: (k) => {
    const cells = read(k.layout);
    const found = rates(cells);
    const defaults = cells.tp + cells.fn;
    const met = k.layout === "sklearn";
    return {
      measure: ["Rappel selon cette lecture", percent(found.recall)],
      figures: [
        ["Défauts selon cette lecture", grouped(defaults)],
        ["Défauts dans le test", grouped(DEFAULTS)],
        ["Précision", percent(found.precision)],
        ["Exactitude", percent(found.accuracy)],
      ],
      repaired: met,
      status: repaired(met, "scikit-learn met la réalité en lignes, la réponse en colonnes, et la classe 0 d’abord : le vrai négatif est en haut à gauche.",
        `cette lecture compte ${grouped(defaults)} défauts, alors que le test en contient ${grouped(DEFAULTS)}. L’exactitude, ${percent(found.accuracy)}, ne bouge pas d’une lecture à l’autre : elle ne signale rien.`),
    };
  },
};

const VIEW_NAMES: Record<View, string> = { count: "le nombre d’images", row: "la part de la ligne", column: "la part de la colonne" };

const DARKEST = "Case la plus foncée, écrit → répondu";

function darkest(digits: DigitReading | null, failed: boolean): ConfusionChallenge {
  const base = {
    id: "darkest" as const,
    name: "La case la plus foncée",
    goal: `Choisissez une couleur qui fasse toujours ressortir, parmi les erreurs, celle qu’une image risque le plus de subir (la plus grande part des images de son chiffre), quel que soit le nombre de ${HEAVY} dans le test.`,
    broken: BASE,
  };
  if (!digits) {
    return {
      ...base,
      story: () => (failed ? "Les chiffres n’ont pas pu être chargés." : "Les chiffres se chargent."),
      judge: () => ({ measure: [DARKEST, "—"], figures: [], repaired: false, status: "Pas encore : les chiffres ne sont pas là." }),
    };
  }
  const at = (view: View, times: number) => {
    const m = weighted(digits.matrix, HEAVY, times);
    const place = topError(m, view);
    return { m, place, count: m[place.truth][place.answered], row: rowShare(m, place.truth, place.answered) ?? 0, column: columnShare(m, place.truth, place.answered) ?? 0 };
  };
  return {
    ...base,
    story: () => {
      const found = at(BASE.view, BASE.times);
      return `Dans ce test, les ${HEAVY} sont ${BASE.times} fois plus nombreux que les autres chiffres. La case d’erreur la plus foncée est « ${found.place.truth} pris pour un ${found.place.answered} », avec ${found.count} images. Ce ne sont pourtant que ${percent(found.row)} des ${found.place.truth}.`;
    },
    judge: (k) => {
      const found = at(k.view, k.times);
      const risk = at("row", k.times).place;
      // Only the share of the line holds whatever the test holds: another colour
      // may fall on the same cell while the digit made frequent is still rare.
      const met = k.view === "row";
      const same = found.place.truth === risk.truth && found.place.answered === risk.answered;
      const notYet = same
        ? `avec ce nombre de ${HEAVY}, ${VIEW_NAMES[k.view]} désigne la même case que la part de la ligne, mais rien ne le garantit : ajoutez des ${HEAVY} et la case se déplace.`
        : k.view === "count"
          ? `le plus grand nombre vient du chiffre le plus présent : ${found.count} images, mais seulement ${percent(found.row)} des ${found.place.truth}.`
          : `la part de la colonne dit d’où viennent les réponses ${found.place.answered}, pas le risque qu’une image de ${found.place.truth} soit prise pour un ${found.place.answered} : ${percent(found.row)} seulement.`;
      return {
        measure: [DARKEST, `${found.place.truth} → ${found.place.answered}`],
        figures: [
          ["Images dans cette case", String(found.count)],
          [`Part des ${found.place.truth}`, percent(found.row)],
          [`Part des réponses ${found.place.answered}`, percent(found.column)],
        ],
        repaired: met,
        status: repaired(met, "la part de la ligne compare chaque chiffre à ses propres images : l’erreur la plus probable ressort, quelle que soit la composition du test.", notYet),
      };
    },
  };
}

const missed = (threshold: number, side: "a" | "b") => countsAt(groups(true)[side], threshold);
const refused = (c: { tp: number; fp: number; fn: number; tn: number }) => (c.tp + c.fp) / (c.tp + c.fp + c.fn + c.tn);
const two = (v: number) => fr(v, 2);

const shared: ConfusionChallenge = {
  id: "shared",
  name: "Le même seuil pour deux groupes",
  goal: `Faites que les deux groupes laissent passer à peu près la même part de leurs défauts, à ${Math.round(CLOSE * 100)} points près, en réglant le seuil du groupe B.`,
  broken: BASE,
  story: () =>
    `Les deux groupes sont refusés au-dessus du même risque estimé, ${two(THRESHOLD_A)}. Le groupe B laisse pourtant passer ${percent(1 - missed(BASE.thresholdB, "b").recall)} de ses défauts, le groupe A ${percent(1 - missed(THRESHOLD_A, "a").recall)}.`,
  judge: (k) => {
    const a = missed(THRESHOLD_A, "a");
    const b = missed(k.thresholdB, "b");
    const gap = a.recall - b.recall;
    const met = Math.abs(gap) <= CLOSE;
    // A risk between the two thresholds: the same estimate, two decisions.
    const between = Math.round((Math.round(THRESHOLD_A * 100) + Math.round(k.thresholdB * 100)) / 2);
    return {
      measure: ["Écart de défauts manqués, en points", fr(Math.abs(gap) * 100, 1)],
      figures: [
        ["Défauts manqués en A", percent(1 - a.recall)],
        ["Défauts manqués en B", percent(1 - b.recall)],
        ["Bons clients refusés en A", percent(a.falsePositiveRate)],
        ["Bons clients refusés en B", percent(b.falsePositiveRate)],
      ],
      repaired: met,
      status: repaired(met,
        `les deux groupes laissent passer à peu près la même part de leurs défauts. Mais ils ne sont pas refusés dans la même proportion (${percent(refused(a))} en A, ${percent(refused(b))} en B), et un client au risque estimé de ${between} % est accepté en A, refusé en B.`,
        gap > 0 ? "le groupe B laisse encore passer plus de défauts que le groupe A : baissez son seuil."
          : "le groupe B laisse maintenant passer moins de défauts que le groupe A : remontez son seuil."),
    };
  },
};

export const confusionChallenges = (digits: DigitReading | null, failed = false): ConfusionChallenge[] => [order, darkest(digits, failed), shared];
