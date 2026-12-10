import type { Kind, Priors, World } from "../../lib/demos/discriminant";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [{ id: "clouds", name: tr("Deux nuages, une frontière", "Two clouds, one boundary") }, { id: "data", name: tr("Peu de points, classes déséquilibrées", "Few points, unbalanced classes") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  clouds: tr("Choisissez la forme des deux nuages et le modèle. Les ellipses sont ce que le modèle retient de chaque classe : un centre et une forme ; la frontière est l’endroit où les deux classes sont également probables.",
    "Choose the shape of the two clouds and the model. The ellipses are what the model keeps of each class: a centre and a shape; the boundary is where both classes are equally likely."),
  data: tr("Faites varier le nombre de points et l’équilibre des classes. Avec peu de points, on compare les deux modèles sur 30 tirages ; avec des classes déséquilibrées, on regarde aussi la petite classe.",
    "Vary the number of points and the balance of the classes. With few points, the two models are compared over 30 draws; with unbalanced classes, the small class is watched too."),
};

export const WORLD_Q = tr("Quelle forme pour les nuages ?", "What shape for the clouds?");
export const KIND_Q = tr("Quel modèle ?", "Which model?");
export const POINTS_Q = tr("Combien de points par classe ?", "How many points per class?");
export const BALANCE_Q = tr("Quel équilibre entre les classes ?", "How balanced are the classes?");
export const PRIORS_Q = tr("Quelles probabilités a priori ?", "Which prior probabilities?");
export const RULE_Q = tr("Quelle règle ?", "Which rule?");

export const WORLD_OPTIONS: [World, string][] = [["shared", tr("même forme, décalés", "same shape, shifted")], ["different", tr("un petit rond dans un grand oblong", "a small round one inside a large oblong one")]];
export const KIND_OPTIONS: [Kind, string][] = [["lda", tr("LDA (une forme commune)", "LDA (one shared shape)")], ["qda", tr("QDA (une forme par classe)", "QDA (one shape per class)")]];
export const PRIORS_OPTIONS: [Priors, string][] = [["estimated", tr("estimées sur les points", "estimated from the points")], ["equal", tr("égales (50 / 50)", "equal (50 / 50)")]];
export type Rule = "nearest" | "lda";
export const RULE_OPTIONS: [Rule, string][] = [["nearest", tr("le centre le plus proche", "the nearest centre")], ["lda", tr("LDA, en unités du nuage", "LDA, in units of the cloud")]];
export type Balance = "even" | "skewed";
export const BALANCE_OPTIONS: [Balance, string][] = [["even", tr("50 / 50", "50 / 50")], ["skewed", tr("90 / 10", "90 / 10")]];

export const EVEN_SIZES = [6, 8, 12, 20, 40, 100];
/** With a rare class, the number given is that of an even draw of the same total: 20 means 36 and 4. */
export const SKEWED_SIZES = [20, 40, 60, 100];
export const percent = (v: number) => percentOf(v, 0);
export const sizeOptions = (sizes: number[]): [number, string][] => sizes.map((v) => [v, String(v)]);

/** The two sizes of a draw of 2n points, with 90 % of them in the first class when the balance is skewed. */
export const countsOf = (n: number, balance: Balance): [number, number] => (balance === "even" ? [n, n] : [Math.round(1.8 * n), Math.round(0.2 * n)]);
