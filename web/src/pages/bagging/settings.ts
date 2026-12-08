import { BASES, FULL, type Base } from "../../lib/demos/bagging";
import { fixed, num, percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "draw", name: tr("Tirer avec remise", "Draw with replacement") },
  { id: "average", name: tr("Moyenner des modèles", "Average models") },
  { id: "samples", name: tr("Biais et variance", "Bias and variance") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  draw: tr(
    "On n’a qu’un échantillon. Tirez-en de nouveaux dedans, avec remise, et voyez de combien la part de défauts change d’un tirage à l’autre.",
    "You have only one sample. Draw new ones from it, with replacement, and see how much the share of defaults changes from one draw to the next.",
  ),
  average: tr(
    "Chaque modèle est appris sur son tirage. Faites la moyenne, et comparez avec le même modèle appris une seule fois.",
    "Each model is trained on its own draw. Average them, and compare with the same model trained once.",
  ),
  samples: tr(
    "La courbe est simulée : on peut donc recommencer avec beaucoup d’échantillons neufs. En haut un modèle sur chacun, en bas une moyenne sur chacun.",
    "The curve is simulated, so you can start over with many new samples. On top, one model on each; below, an average on each.",
  ),
};

export const SIZE_Q = tr("Combien de clients dans l’échantillon ?", "How many clients in the sample?");
export const DRAWS_Q = tr("Combien de tirages ?", "How many draws?");
export const WHICH_Q = tr("Quel tirage regarder ?", "Which draw to look at?");
export const MODEL_Q = tr("Quel modèle apprendre sur chaque tirage ?", "Which model to train on each draw?");
export const COUNT_Q = tr("Combien de modèles moyenner ?", "How many models to average?");
export const BLOCK_Q = tr("Combien de mois par bloc ?", "How many months per block?");
export const SIZES = [20, 100, 500, 2000];
export const DRAWS = [10, 50, 200, 1000];
export const COUNTS = [1, 2, 5, 10, 25, 50, 100, 200];
/** How many models are averaged on each sample of the third part. */
export const EACH = 50;
export const NAMES = [
  tr("une droite", "a line"), tr("arbre à 1 coupe", "1-split tree"), tr("arbre à 3 niveaux", "3-level tree"), tr("arbre à 6 niveaux", "6-level tree"), tr("arbre profond", "deep tree"),
];
export const OPTIONS = BASES.map((base, i): [Base, string] => [base, NAMES[i]]);
/** The three models of the lesson: too stiff, still stiff, and flexible. */
export const LESSON_OPTIONS = OPTIONS.filter(([base]) => base === "line" || base === 1 || base === FULL);
export const OPENING = { size: 100, draws: 200, which: 1, base: FULL as Base, count: 25 };

export const percent = (v: number) => percentOf(v, 1);
export const three = (v: number) => num(v, 3);
/** Four decimals, even close to nothing: a squared bias reads better than a power of ten. */
export const four = (v: number) => fixed(v, 4);
