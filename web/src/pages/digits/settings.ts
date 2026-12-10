import type { FewFix, InvertFix, ShiftFix } from "../../lib/challenges/digits";
import type { Image } from "../../lib/demos/cnn";
import { SIDE } from "../../lib/demos/digits";
import { fixed, percentOf } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

export const PARTS = [{ id: "draw", name: tr("Dessinez", "Draw") }, { id: "layers", name: tr("Couche après couche", "Layer by layer") }, { id: "learn", name: tr("L’apprentissage", "The learning") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  draw: tr("Tracez un chiffre de 0 à 9 dans le carré, à la souris ou au doigt. Le réseau le lit pendant que vous dessinez. Pas envie de dessiner ? Prenez une image jamais vue.", "Draw a digit from 0 to 9 in the square, with the mouse or a finger. The network reads it as you draw. Don’t feel like drawing? Take an image it has never seen."),
  layers: tr("Le même chiffre, suivi étage après étage : ce que chaque filtre en tire, puis ce que chaque carte apporte à la réponse.", "The same digit, followed stage after stage: what each filter draws from it, then what each map adds to the answer."),
  learn: tr("Revenez en arrière : le réseau tel qu’il était après quelques images, devant le même chiffre.", "Go back in time: the network as it was after a few images, facing the same digit."),
};

export const MARK = tr("Après combien d’images ?", "After how many images?");
export const LOOK = tr("Que faire à l’image avant de la lire ?", "What to do to the image before reading it?");
export const LEARN = tr("Que changer à l’apprentissage ?", "What to change in the learning?");
const NOTHING = tr("Rien", "Nothing");
const CONTRAST = tr("Renforcer le contraste", "Boost the contrast");
const CENTRE = tr("Remettre le chiffre au centre", "Put the digit back in the center");
export const SHIFT_OPTIONS: [ShiftFix, string][] = [["none", NOTHING], ["contrast", CONTRAST], ["thick", tr("Épaissir le trait", "Thicken the stroke")], ["centre", CENTRE]];
export const INVERT_OPTIONS: [InvertFix, string][] = [["none", NOTHING], ["contrast", CONTRAST], ["centre", CENTRE], ["invert", tr("Inverser noir et blanc", "Swap black and white")]];
export const FEW_OPTIONS: [FewFix, string][] = [["none", NOTHING], ["longer", tr("Trois fois plus de passages", "Three times more passes")], ["wider", tr("Deux fois plus de filtres", "Twice as many filters")], ["more", tr("Cinquante fois plus d’images", "Fifty times more images")]];

export const percent = (v: number) => percentOf(Math.round(v * 100) / 100);
export const written = (v: number) => v.toLocaleString(LOCALE);
export const two = (v: number) => fixed(v, 2);
export const largest = (grids: Image[]) => Math.max(1e-9, ...grids.flat(2).map(Math.abs));
/** The maps of a layer, never negative after the ReLU, shown like images: the strongest answer of all is white. */
export const lit = (maps: Image[]) => {
  const most = largest(maps);
  return maps.map((map) => map.map((row) => row.map((v) => v / most)));
};
export const BLANK: Image = Array.from({ length: SIDE }, () => Array.from({ length: SIDE }, () => 0));

/** The softmax of the sheet, worked on three scores only. */
const SCORES: [string, number][] = [["7", 3], ["1", 1], ["9", 0]];
export const TOTAL = SCORES.reduce((t, [, s]) => t + dmath.exp(s), 0);
export const SOFTMAX = SCORES.map(([digit, score]) => [digit, String(score), two(dmath.exp(score)), two(dmath.exp(score) / TOTAL)]);
