import { DIGIT, number, slideRun, type BrightFix, type StrideFix, type TurnedFix } from "../../lib/challenges/convolution";
import { SQUARE, windowAt, type FilterId, type Grid } from "../../lib/demos/convolution";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "slide", name: tr("Le filtre, case après case", "The filter, cell by cell") },
  { id: "applied", name: tr("Chaque filtre voit autre chose", "Each filter sees something else") },
  { id: "size", name: tr("Taille, pas et marge", "Size, stride and padding") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  slide: tr("Une image de 8 cases de côté, un carré clair au milieu, et un filtre de 3 sur 3. Choisissez le filtre, puis faites-le avancer case après case.",
    "An image 8 cells on a side, a light square in the middle, and a 3 by 3 filter. Pick the filter, then move it along cell by cell."),
  applied: tr("Le même dessin, quatre filtres. Voyez ce que chacun fait ressortir.", "The same drawing, four filters. See what each one brings out."),
  size: tr(`Une image de ${DIGIT} cases de côté, comme un chiffre manuscrit. Réglez le balayage et regardez la taille de la carte.`,
    `An image ${DIGIT} cells on a side, like a handwritten digit. Set the sweep and watch the size of the map.`),
};
export const SLID: [FilterId, string][] = [["vertical", tr("Bords verticaux", "Vertical edges")], ["horizontal", tr("Bords horizontaux", "Horizontal edges")]];
export const APPLIED: [FilterId, string][] = [...SLID, ["blur", tr("Flou", "Blur")], ["sharpen", tr("Netteté", "Sharpen")]];
export const BRIGHT_OPTIONS: [BrightFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["threshold", tr("Un seuil plus haut", "A higher threshold")],
  ["double", tr("Doubler les poids", "Double the weights")], ["centre", tr("Retirer la moyenne des poids", "Subtract the mean of the weights")],
];
export const STRIDE_OPTIONS: [StrideFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["low", tr("Un seuil deux fois plus bas", "A threshold twice as low")],
  ["two", tr("Un pas de 2", "A stride of 2")], ["one", tr("Un pas de 1", "A stride of 1")],
];
export const TURNED_OPTIONS: [TurnedFix, string][] = [
  ["none", tr("Rien", "Nothing")], ["low", tr("Un seuil deux fois plus bas", "A threshold twice as low")],
  ["double", tr("Doubler les poids", "Double the weights")], ["four", tr("Quatre filtres, un par sens", "Four filters, one per direction")],
];

export const SLIDE = tr("Quel filtre faire glisser ?", "Which filter to slide?");
export const APPLY = tr("Quel filtre appliquer ?", "Which filter to apply?");
export const SIZE = tr("Quelle taille de filtre ?", "What filter size?");
export const STRIDE = tr("De combien avance-t-il à chaque pas ?", "How far does it move at each step?");
export const MARGIN = tr("Quelle marge autour de l’image ?", "How much padding around the image?");
export const BRIGHT = tr("Que changer au filtre ?", "What to change in the filter?");
export const SCAN = tr("Que changer au balayage ?", "What to change in the sweep?");
export const DETECT = tr("Que changer à la détection ?", "What to change in the detection?");

export const signed = (v: number) => number(v);
/** "−1×0 + 0×1 + 1×1": one row of the filter against the row of the window under it. */
export const products = (weights: number[], pixels: number[]) => weights.map((w, i) => `${signed(w)}×${signed(pixels[i])}`).join(" + ");
export const rowSums = (filter: Grid, window: Grid) => filter.map((row, r) => row.reduce((t, w, c) => t + w * window[r][c], 0));

/** The window of the slides of the sheet: the corner of the square, on its second row and column. */
export const CORNER = 1;
export const HAND = (() => {
  const { filter } = slideRun("vertical", 1);
  const window = windowAt(SQUARE, CORNER, CORNER, 3);
  const sums = rowSums(filter, window);
  const rows = [tr("En haut", "Top"), tr("Au milieu", "Middle"), tr("En bas", "Bottom")].map((name, r) => [name, products(filter[r], window[r]), signed(sums[r])]);
  return { rows: [...rows, [tr("Somme", "Sum"), sums.map(signed).join(" + "), signed(sums.reduce((a, b) => a + b, 0))]], sums, total: sums.reduce((a, b) => a + b, 0) };
})();
