import type { BoundaryLoss, ProbabilityLoss, RegressionLoss } from "../../lib/demos/losses";
import { residualLoss } from "../../lib/demos/losses";
import { fixed as formatted } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";

export const PARTS = [
  { id: "line", name: tr("Tirer une droite", "Drawing a line") },
  { id: "class", name: tr("Classer avec une marge", "Classifying with a margin") },
  { id: "proba", name: tr("Juger une probabilité", "Judging a probability") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  line: tr(
    "Un point est à l’écart des autres. Tirez-le, ou réglez sa hauteur, et regardez les trois droites : chacune est la meilleure pour sa perte.",
    "One point sits apart from the others. Drag it, or set its height, and watch the three lines: each is the best for its loss.",
  ),
  class: tr(
    "Un seul point à classer. Sa marge est positive quand il est du bon côté, et d’autant plus grande qu’il est alors loin de la frontière. Déplacez-le et lisez ce qu’il coûte.",
    "A single point to classify. Its margin is positive when it is on the right side, and larger the farther it then is from the boundary. Move it and read what it costs.",
  ),
  proba: tr(
    "La bonne réponse est oui. Réglez le score du modèle, qui devient une probabilité, et comparez les pentes des deux pertes.",
    "The right answer is yes. Set the model’s score, which becomes a probability, and compare the slopes of the two losses.",
  ),
};
export const LINE_OPTIONS: [RegressionLoss, string][] = [["squared", tr("Au carré", "Squared")], ["absolute", tr("Absolue", "Absolute")], ["huber", "Huber"]];
export const BOUNDARY_OPTIONS: [BoundaryLoss, string][] = [
  ["squared", tr("Au carré", "Squared")], ["absolute", tr("Absolue", "Absolute")], ["logistic", tr("Logistique", "Logistic")], ["hinge", tr("Charnière", "Hinge")],
];
export const LEARN_OPTIONS: [ProbabilityLoss, string][] = [["squared", tr("Erreur au carré", "Squared error")], ["cross", tr("Entropie croisée", "Cross-entropy")]];

export const HEIGHT = tr("À quelle hauteur placer le point à l’écart ?", "How high to put the outlying point?");
export const PLACE = tr("Où le placer de gauche à droite ?", "Where to put it from left to right?");
export const THRESHOLD = tr("À partir de quel écart Huber cesse-t-il d’élever au carré ?", "Beyond what gap does Huber stop squaring?");
export const MARGIN = tr("Quelle est sa marge ?", "What is its margin?");
export const SCORE = tr("Quel est le score du modèle ?", "What is the model’s score?");
export const LINE_LOSS = tr("Quelle perte minimiser pour la droite ?", "Which loss to minimize for the line?");
export const BOUNDARY_LOSS = tr("Quelle perte minimiser pour la frontière ?", "Which loss to minimize for the boundary?");
export const LEARN_LOSS = tr("Sur quelle perte descendre ?", "Which loss to descend?");
export const RATE = tr("Quelle taille de pas ?", "What step size?");

/** A number with a fixed count of decimals, in the language of the page; what rounds to nothing has no sign. */
export const fixed = (v: number, digits: number) => {
  const text = formatted(v, digits);
  return Number(v.toFixed(digits)) === 0 ? text.replace("−", "") : text;
};
/** At most two decimals, without trailing zeros. */
export const short = (v: number) => (Math.round(v * 100) / 100).toLocaleString(LOCALE, { maximumFractionDigits: 2, useGrouping: false }).replace("-", "−");
export const percent = (p: number) => `${fixed(p * 100, p < 0.01 ? 3 : 1)}${tr(" %", "%")}`;
export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));

/** The five answers of the hand computation: the last one is far from the others. */
export const ANSWERS = [1, 2, 3, 4, 100];
export const MEAN = ANSWERS.reduce((t, v) => t + v, 0) / ANSWERS.length;
export const MEDIAN = 3;
export const HAND: [string, RegressionLoss][] = [
  [tr("somme des écarts au carré", "sum of squared gaps"), "squared"],
  [tr("somme des écarts absolus", "sum of absolute gaps"), "absolute"],
  [tr("somme de Huber, seuil 1", "Huber sum, threshold 1"), "huber"],
];
export const spent = (loss: RegressionLoss, c: number) => String(ANSWERS.reduce((t, v) => t + residualLoss(loss, v - c, 1), 0));

export const WHICH: [situation: string, loss: string, aim: string][] = [
  [tr("Une réponse chiffrée, sans valeurs aberrantes", "A numeric answer, with no outliers"), tr("au carré", "squared"), tr("la moyenne de y sachant x", "the mean of y given x")],
  [tr("Quelques réponses aberrantes", "A few outlying answers"), tr("absolue", "absolute"), tr("la médiane de y sachant x", "the median of y given x")],
  [tr("Un bruit ordinaire et quelques écarts énormes", "Ordinary noise and a few huge gaps"), "Huber", tr("un compromis, réglé par son seuil", "a compromise, set by its threshold")],
  [tr("Deux classes, et l’on veut des probabilités", "Two classes, and you want probabilities"), tr("entropie croisée (log-loss)", "cross-entropy (log-loss)"), tr("la probabilité de chaque classe", "the probability of each class")],
  [tr("Deux classes, seule la frontière compte", "Two classes, only the boundary matters"), tr("charnière (SVM)", "hinge (SVM)"), tr("une marge d’au moins 1", "a margin of at least 1")],
  [tr("Une erreur coûte plus cher que l’autre", "One error costs more than the other"), tr("la même, pondérée", "the same, weighted"), tr("moins d’erreurs du côté cher", "fewer errors on the costly side")],
  [tr("Juger le modèle à la fin", "Judging the model at the end"), tr("0/1, soit le taux d’erreur", "0/1, i.e. the error rate"), tr("rien à descendre : sa pente est nulle presque partout", "nothing to descend: its slope is zero almost everywhere")],
];
