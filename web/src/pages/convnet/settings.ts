import { DIGIT, SIDE, type FieldFix, type OnceFix, type PlaceFix } from "../../lib/challenges/cnn";
import { pooled, type Image, type Shape } from "../../lib/demos/cnn";
import { percentOf } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";

export const PARTS = [
  { id: "chain", name: tr("La chaîne, étage après étage", "The chain, stage by stage") },
  { id: "learn", name: tr("Les filtres s’apprennent", "Filters are learned") },
  { id: "view", name: tr("Ce que voit une case", "What a cell sees") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  chain: tr(
    `Un réseau déjà entraîné à nommer trois barres, dans une image de ${SIDE} cases de côté. Dessinez-en une et déplacez-la.`,
    `A network already trained to name three bars, in an image ${SIDE} cells on a side. Draw one and move it around.`,
  ),
  learn: tr(
    "Le même réseau, depuis le début. Personne ne choisit ses filtres : faites défiler les passages sur les exemples et regardez-les se former.",
    "The same network, from the start. Nobody chooses its filters: step through the passes over the examples and watch them form.",
  ),
  view: tr(
    `Une image de ${DIGIT} cases de côté, comme un chiffre manuscrit. Empilez des filtres de 3 sur 3 et regardez ce qu’une case finit par voir.`,
    `An image ${DIGIT} cells on a side, like a handwritten digit. Stack 3-by-3 filters and see what a cell ends up seeing.`,
  ),
};
export const BARS: [number, string][] = [[0, tr("Barre debout", "Vertical bar")], [1, tr("Barre couchée", "Horizontal bar")], [2, tr("Barre penchée", "Diagonal bar")]];
export const POOLING: [boolean, string][] = [[false, tr("Non", "No")], [true, tr("Oui", "Yes")]];
const NOTHING = tr("Rien", "Nothing");
export const ONCE_OPTIONS: [OnceFix, string][] = [
  ["none", NOTHING], ["wider", tr("Quatre fois plus de neurones", "Four times as many neurons")],
  ["longer", tr("Dix fois plus de passages", "Ten times as many passes")], ["conv", tr("Des filtres qui glissent", "Sliding filters")],
];
export const PLACE_OPTIONS: [PlaceFix, string][] = [
  ["none", NOTHING], ["more", tr("Trois fois plus de filtres", "Three times as many filters")],
  ["longer", tr("Cinq fois plus de passages", "Five times as many passes")], ["halves", tr("Un maximum en haut, un en bas", "One maximum on top, one on the bottom")],
];
export const FIELD_OPTIONS: [FieldFix, string][] = [
  ["none", NOTHING], ["more", tr("Trois fois plus de filtres", "Three times as many filters")],
  ["wide", tr("Un filtre de 7 sur 7", "A 7-by-7 filter")], ["deeper", tr("Une seconde couche de filtres", "A second layer of filters")],
];

export const BAR = tr("Quelle barre dessiner ?", "Which bar should be drawn?");
export const HEIGHT = tr("À quelle hauteur ?", "At what height?");
export const ACROSS = tr("Plus à gauche ou à droite ?", "Further left or right?");
export const LAYERS = tr("Combien de couches de filtres ?", "How many layers of filters?");
export const POOL = tr("Un regroupement 2 × 2 après chaque couche ?", "A 2 × 2 pooling after each layer?");
export const ONCE = tr("Que changer au réseau relié à tout ?", "What should change in the fully connected network?");
export const PLACE = tr("Que changer pour la hauteur ?", "What should change for the height?");
export const FIELD = tr("Que changer pour voir l’écart ?", "What should change to see the gap?");

export const percent = (v: number) => percentOf(v);
export const written = (v: number) => v.toLocaleString(LOCALE);
export const largest = (grids: Image[]) => Math.max(1e-9, ...grids.flat(2).map(Math.abs));

/** The network linked to every pixel that the sheet counts against the one of four filters. */
export const LINKED: Shape = { side: SIDE, blocks: [{ filters: 16, size: SIDE, pool: false }], gather: "whole", classes: 3 };

/** The small map pooled by hand on the sheet. */
export const HAND: Image = [[1, 3, 0, 2], [2, 0, 1, 1], [0, 0, 4, 0], [5, 1, 0, 2]];
export const BLOCKS = tr(["Haut gauche", "Haut droite", "Bas gauche", "Bas droite"], ["Top left", "Top right", "Bottom left", "Bottom right"]).map((name, i) => {
  const [r, c] = [2 * Math.floor(i / 2), 2 * (i % 2)];
  const kept = pooled(HAND)[r / 2][c / 2];
  return [name, `max(${[HAND[r][c], HAND[r][c + 1], HAND[r + 1][c], HAND[r + 1][c + 1]].join(tr(" ; ", "; "))})`, String(kept)];
});
