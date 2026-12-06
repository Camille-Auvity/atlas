import { repaired, type Challenge } from "../challenge";
import { columnShare, COURSE_MATRIX, groups, PRINTED, read, rowShare, topError, weighted, type DigitReading, type Layout, type View } from "../demos/confusion";
import { countsAt, rates } from "../demos/roc";
import { num, percentOf } from "../format";
import { LOCALE, tr } from "../i18n";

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

const percent = (v: number) => percentOf(v, 1);
const grouped = (v: number) => v.toLocaleString(LOCALE);
const DEFAULTS = COURSE_MATRIX.tp + COURSE_MATRIX.fn;

const order: ConfusionChallenge = {
  id: "order",
  name: tr("La matrice lue à l’envers", "The matrix read backwards"),
  goal: tr("Retrouvez le rappel du modèle : lisez les quatre nombres de façon que le compte des défauts tombe juste.",
    "Find the model’s recall: read the four numbers so that the count of defaults comes out right."),
  broken: BASE,
  story: () =>
    tr(`Un script scikit-learn affiche [[${PRINTED[0]}, ${PRINTED[1]}], [${PRINTED[2]}, ${PRINTED[3]}]] pour les ${grouped(9000)} clients de test du cours, dont ${grouped(DEFAULTS)} ont fait défaut. Le rapport lit les cases comme sur la diapositive, les défauts détectés en haut à gauche, et annonce un rappel de ${percent(rates(read(BASE.layout)).recall)}.`,
      `A scikit-learn script prints [[${PRINTED[0]}, ${PRINTED[1]}], [${PRINTED[2]}, ${PRINTED[3]}]] for the course’s ${grouped(9000)} test clients, of whom ${grouped(DEFAULTS)} defaulted. The report reads the cells as on the slide, with the defaults caught at the top left, and announces a recall of ${percent(rates(read(BASE.layout)).recall)}.`),
  judge: (k) => {
    const cells = read(k.layout);
    const found = rates(cells);
    const defaults = cells.tp + cells.fn;
    const met = k.layout === "sklearn";
    return {
      measure: [tr("Rappel selon cette lecture", "Recall under this reading"), percent(found.recall)],
      figures: [
        [tr("Défauts selon cette lecture", "Defaults under this reading"), grouped(defaults)],
        [tr("Défauts dans le test", "Defaults in the test"), grouped(DEFAULTS)],
        [tr("Précision", "Precision"), percent(found.precision)],
        [tr("Exactitude", "Accuracy"), percent(found.accuracy)],
      ],
      repaired: met,
      status: repaired(met,
        tr("scikit-learn met la réalité en lignes, la réponse en colonnes, et la classe 0 d’abord : le vrai négatif est en haut à gauche.",
          "scikit-learn puts the truth in rows, the answer in columns, and class 0 first: the true negative is at the top left."),
        tr(`cette lecture compte ${grouped(defaults)} défauts, alors que le test en contient ${grouped(DEFAULTS)}. L’exactitude, ${percent(found.accuracy)}, ne bouge pas d’une lecture à l’autre : elle ne signale rien.`,
          `this reading counts ${grouped(defaults)} defaults, while the test holds ${grouped(DEFAULTS)}. Accuracy, ${percent(found.accuracy)}, does not move from one reading to another: it flags nothing.`)),
    };
  },
};

const VIEW_NAMES: Record<View, string> = {
  count: tr("le nombre d’images", "the number of images"), row: tr("la part de la ligne", "the share of the row"), column: tr("la part de la colonne", "the share of the column"),
};

const DARKEST = tr("Case la plus foncée, écrit → répondu", "Darkest cell, written → answered");

function darkest(digits: DigitReading | null, failed: boolean): ConfusionChallenge {
  const base = {
    id: "darkest" as const,
    name: tr("La case la plus foncée", "The darkest cell"),
    goal: tr(`Choisissez une couleur qui fasse toujours ressortir, parmi les erreurs, celle qu’une image risque le plus de subir (la plus grande part des images de son chiffre), quel que soit le nombre de ${HEAVY} dans le test.`,
      `Choose a color that always makes stand out, among the errors, the one an image is most at risk of suffering (the largest share of the images of its digit), whatever the number of ${HEAVY}s in the test.`),
    broken: BASE,
  };
  if (!digits) {
    return {
      ...base,
      story: () => (failed ? tr("Les chiffres n’ont pas pu être chargés.", "The digits could not be loaded.") : tr("Les chiffres se chargent.", "The digits are loading.")),
      judge: () => ({ measure: [DARKEST, "—"], figures: [], repaired: false, status: tr("Pas encore : les chiffres ne sont pas là.", "Not yet: the digits are not loaded.") }),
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
      return tr(`Dans ce test, les ${HEAVY} sont ${BASE.times} fois plus nombreux que les autres chiffres. La case d’erreur la plus foncée est « ${found.place.truth} pris pour un ${found.place.answered} », avec ${found.count} images. Ce ne sont pourtant que ${percent(found.row)} des ${found.place.truth}.`,
        `In this test, the ${HEAVY}s are ${BASE.times} times more numerous than the other digits. The darkest error cell is “${found.place.truth} taken for a ${found.place.answered}”, with ${found.count} images. Yet that is only ${percent(found.row)} of the ${found.place.truth}s.`);
    },
    judge: (k) => {
      const found = at(k.view, k.times);
      const risk = at("row", k.times).place;
      // Only the share of the line holds whatever the test holds: another colour
      // may fall on the same cell while the digit made frequent is still rare.
      const met = k.view === "row";
      const same = found.place.truth === risk.truth && found.place.answered === risk.answered;
      const notYet = same
        ? tr(`avec ce nombre de ${HEAVY}, ${VIEW_NAMES[k.view]} désigne la même case que la part de la ligne, mais rien ne le garantit : ajoutez des ${HEAVY} et la case se déplace.`,
          `with this number of ${HEAVY}s, ${VIEW_NAMES[k.view]} points to the same cell as the share of the row, but nothing guarantees it: add more ${HEAVY}s and the cell moves.`)
        : k.view === "count"
          ? tr(`le plus grand nombre vient du chiffre le plus présent : ${found.count} images, mais seulement ${percent(found.row)} des ${found.place.truth}.`,
            `the largest number comes from the most frequent digit: ${found.count} images, but only ${percent(found.row)} of the ${found.place.truth}s.`)
          : tr(`la part de la colonne dit d’où viennent les réponses ${found.place.answered}, pas le risque qu’une image de ${found.place.truth} soit prise pour un ${found.place.answered} : ${percent(found.row)} seulement.`,
            `the share of the column says where the ${found.place.answered} answers come from, not the risk that a ${found.place.truth} is taken for a ${found.place.answered}: only ${percent(found.row)}.`);
      return {
        measure: [DARKEST, `${found.place.truth} → ${found.place.answered}`],
        figures: [
          [tr("Images dans cette case", "Images in this cell"), String(found.count)],
          [tr(`Part des ${found.place.truth}`, `Share of the ${found.place.truth}s`), percent(found.row)],
          [tr(`Part des réponses ${found.place.answered}`, `Share of the ${found.place.answered} answers`), percent(found.column)],
        ],
        repaired: met,
        status: repaired(met, tr("la part de la ligne compare chaque chiffre à ses propres images : l’erreur la plus probable ressort, quelle que soit la composition du test.",
          "the share of the row compares each digit with its own images: the likeliest error stands out, whatever the makeup of the test."), notYet),
      };
    },
  };
}

const missed = (threshold: number, side: "a" | "b") => countsAt(groups(true)[side], threshold);
const refused = (c: { tp: number; fp: number; fn: number; tn: number }) => (c.tp + c.fp) / (c.tp + c.fp + c.fn + c.tn);
const two = (v: number) => num(v, 2);

const shared: ConfusionChallenge = {
  id: "shared",
  name: tr("Le même seuil pour deux groupes", "The same threshold for two groups"),
  goal: tr(`Faites que les deux groupes laissent passer à peu près la même part de leurs défauts, à ${Math.round(CLOSE * 100)} points près, en réglant le seuil du groupe B.`,
    `Make the two groups let through about the same share of their defaults, within ${Math.round(CLOSE * 100)} points, by setting group B’s threshold.`),
  broken: BASE,
  story: () =>
    tr(`Les deux groupes sont refusés au-dessus du même risque estimé, ${two(THRESHOLD_A)}. Le groupe B laisse pourtant passer ${percent(1 - missed(BASE.thresholdB, "b").recall)} de ses défauts, le groupe A ${percent(1 - missed(THRESHOLD_A, "a").recall)}.`,
      `Both groups are refused above the same estimated risk, ${two(THRESHOLD_A)}. Yet group B lets through ${percent(1 - missed(BASE.thresholdB, "b").recall)} of its defaults, group A ${percent(1 - missed(THRESHOLD_A, "a").recall)}.`),
  judge: (k) => {
    const a = missed(THRESHOLD_A, "a");
    const b = missed(k.thresholdB, "b");
    const gap = a.recall - b.recall;
    const met = Math.abs(gap) <= CLOSE;
    // A risk between the two thresholds: the same estimate, two decisions.
    const between = Math.round((Math.round(THRESHOLD_A * 100) + Math.round(k.thresholdB * 100)) / 2);
    return {
      measure: [tr("Écart de défauts manqués, en points", "Gap in missed defaults, in points"), num(Math.abs(gap) * 100, 1)],
      figures: [
        [tr("Défauts manqués en A", "Defaults missed in A"), percent(1 - a.recall)],
        [tr("Défauts manqués en B", "Defaults missed in B"), percent(1 - b.recall)],
        [tr("Bons clients refusés en A", "Good clients refused in A"), percent(a.falsePositiveRate)],
        [tr("Bons clients refusés en B", "Good clients refused in B"), percent(b.falsePositiveRate)],
      ],
      repaired: met,
      status: repaired(met,
        tr(`les deux groupes laissent passer à peu près la même part de leurs défauts. Mais ils ne sont pas refusés dans la même proportion (${percent(refused(a))} en A, ${percent(refused(b))} en B), et un client au risque estimé de ${between} % est accepté en A, refusé en B.`,
          `the two groups let through about the same share of their defaults. But they are not refused in the same proportion (${percent(refused(a))} in A, ${percent(refused(b))} in B), and a client with an estimated risk of ${between}% is accepted in A, refused in B.`),
        gap > 0 ? tr("le groupe B laisse encore passer plus de défauts que le groupe A : baissez son seuil.", "group B still lets through more defaults than group A: lower its threshold.")
          : tr("le groupe B laisse maintenant passer moins de défauts que le groupe A : remontez son seuil.", "group B now lets through fewer defaults than group A: raise its threshold.")),
    };
  },
};

export const confusionChallenges = (digits: DigitReading | null, failed = false): ConfusionChallenge[] => [order, darkest(digits, failed), shared];
