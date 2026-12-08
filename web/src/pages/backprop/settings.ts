import { COURSE_NET, WEIGHTS, type Bug, type Walk, type Weight } from "../../lib/demos/backprop";
import { powers } from "../../lib/format";
import { LANG, LOCALE, tr } from "../../lib/i18n";

export const WEIGHT_PART = tr("Un poids à la loupe", "A weight up close");
export const PARTS = [
  { id: "walk", name: tr("Remonter l’erreur", "Sending the error back") },
  { id: "weight", name: WEIGHT_PART },
  { id: "cost", name: tr("Ce que ça coûte", "What it costs") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  walk: tr("Le réseau à deux neurones du cours. Après le passage avant, faites remonter l’erreur une étape à la fois, et changez l’observation.", "The two-neuron network of the course. After the forward pass, send the error back one step at a time, and change the observation."),
  weight: tr("Choisissez un poids et déplacez-le seul : la courbe montre la perte. La droite en tirets porte la pente que donne la rétropropagation.", "Pick a weight and move it alone: the curve shows the loss. The dashed line carries the slope that backpropagation gives."),
  cost: tr("Pour descendre, il faut la pente de tous les poids. Comparez la rétropropagation avec la mesure d’un poids après l’autre.", "To go down, you need the slope of every weight. Compare backpropagation with measuring one weight after another."),
};

export const STEP = tr("À quelle étape en est le calcul ?", "Which step is the calculation at?");
export const FIRST = tr("Que vaut x₁ ?", "What is x₁?");
export const SECOND = tr("Que vaut x₂ ?", "What is x₂?");
export const WANTED = tr("Quelle réponse attendait-on ?", "What answer was expected?");
export const WHICH = tr("Quel poids regarder ?", "Which weight to look at?");
export const MOVE = tr("Où placer ce poids ?", "Where to put this weight?");
export const WIDE = tr("Combien de neurones par couche ?", "How many neurons per layer?");
export const DEEP = tr("Combien de couches cachées ?", "How many hidden layers?");
export const THROUGH = tr("Par quoi multiplier l’erreur qui traverse un neurone ?", "What to multiply the error by as it passes through a neuron?");
export const WHEN = tr("Quand corriger les poids de sortie ?", "When to update the output weights?");
export const RESET = tr("Quand remettre les pentes à zéro ?", "When to reset the slopes to zero?");
export const RATE = tr("Quelle taille de pas ?", "What step size?");

export const THROUGH_OPTIONS: [Bug["through"], string][] = [["nothing", tr("par rien", "by nothing")], ["value", tr("par g(z)", "by g(z)")], ["slope", tr("par g′(z)", "by g′(z)")]];
export const WHEN_OPTIONS: [Bug["when"], string][] = [["early", tr("dès que leur pente est connue", "as soon as their slope is known")], ["after", tr("après tout le retour", "after the whole backward pass")]];
export const RESET_OPTIONS: [Bug["reset"], string][] = [["never", tr("jamais", "never")], ["epoch", tr("à chaque époque", "every epoch")], ["batch", tr("à chaque mini-lot", "every mini-batch")]];

/** The forward pass, then the four stages of the way back. */
export const STEPS = 5;
export const LABELS: Record<Weight, string> = { w11: "w₁₁", w12: "w₁₂", w21: "w₂₁", w22: "w₂₂", b1: "b₁", b2: "b₂", v1: "v₁", v2: "v₂", c: "c" };
export const OPTIONS = WEIGHTS.map((name): [Weight, string] => [name, LABELS[name]]);
export const WIDTHS = [2, 8, 32, 128, 512];
export const DEPTHS = [1, 2, 4, 8];
export const INPUTS = 20;
export const OPENING = { step: 0, x1: 1, x2: 2, y: 2, name: "w22" as Weight, shift: 0, width: 8, depth: 2 };

/** A setting, without needless zeros. */
export const plain = (v: number) => {
  const text = String(Math.round(v * 1000) / 1000).replace("-", "−");
  return LANG === "en" ? text : text.replace(".", ",");
};
/** The same number inside a calculation, in brackets when negative. */
export const n = (v: number) => (v < 0 ? `(${plain(v)})` : plain(v));
/**
 * A difference of two losses is never quite zero where nothing moves, least of
 * all at a corner. No slope the settings can reach is this small without being zero.
 */
export const clean = (v: number) => (Math.abs(v) < 1e-4 ? 0 : v);
export const whole = (v: number) => (v < 1e9 ? Math.round(v).toLocaleString(LOCALE) : powers(v));

export type Row = [name: string, calculation: string, result: number];

/** What a row says in front of a weight: "pente sur v₁", cut back to "v₁" in the table of the course. */
export const SLOPE_OF = tr("pente sur ", "slope of ");

/** The calculations of one step, on the observation shown. */
export function rows(step: number, x: number[], y: number, pass: Walk): Row[] {
  const [first, last] = COURSE_NET;
  const sum = (j: number) => `${n(first.b[j])} + ${n(first.w[j][0])} × ${n(x[0])} + ${n(first.w[j][1])} × ${n(x[1])}`;
  if (step === 0) {
    return [
      ["z₁", sum(0), pass.z[0]],
      ["h₁", "max(0, z₁)", pass.h[0]],
      ["z₂", sum(1), pass.z[1]],
      ["h₂", "max(0, z₂)", pass.h[1]],
      ["ŷ", `${n(last.b[0])} + ${n(last.w[0][0])} × ${n(pass.h[0])} + ${n(last.w[0][1])} × ${n(pass.h[1])}`, pass.output],
    ];
  }
  if (step === 1) {
    return [[tr("erreur", "error"), `${n(pass.output)} − ${n(y)}`, pass.error], [tr("perte", "loss"), `½ × ${n(pass.error)}²`, pass.loss]];
  }
  if (step === 2) {
    return [
      [`${SLOPE_OF}v₁`, `${n(pass.error)} × ${n(pass.h[0])}`, pass.slope.v1],
      [`${SLOPE_OF}v₂`, `${n(pass.error)} × ${n(pass.h[1])}`, pass.slope.v2],
      [`${SLOPE_OF}c`, `${n(pass.error)} × 1`, pass.slope.c],
    ];
  }
  if (step === 3) {
    return [0, 1].map((j): Row => [tr(`erreur au neurone ${j + 1}`, `error at neuron ${j + 1}`), `${n(pass.error)} × ${n(last.w[0][j])} × ${pass.z[j] > 0 ? 1 : 0}`, pass.reaching[j]]);
  }
  return [0, 1].flatMap((j): Row[] => [
    [`${SLOPE_OF}w${"₁₂"[j]}₁`, `${n(pass.reaching[j])} × ${n(x[0])}`, pass.slope[j === 0 ? "w11" : "w21"]],
    [`${SLOPE_OF}w${"₁₂"[j]}₂`, `${n(pass.reaching[j])} × ${n(x[1])}`, pass.slope[j === 0 ? "w12" : "w22"]],
    [`${SLOPE_OF}b${"₁₂"[j]}`, `${n(pass.reaching[j])} × 1`, pass.slope[j === 0 ? "b1" : "b2"]],
  ]);
}

/** The error that reaches the neuron of a weight, and what entered through that weight. */
export function factors(name: Weight, x: number[], pass: Walk): [reaching: number, entered: number] {
  if (name === "c") return [pass.error, 1];
  if (name === "v1" || name === "v2") return [pass.error, pass.h[name === "v1" ? 0 : 1]];
  const j = name === "w11" || name === "w12" || name === "b1" ? 0 : 1;
  return [pass.reaching[j], name === "b1" || name === "b2" ? 1 : x[name === "w11" || name === "w21" ? 0 : 1]];
}
