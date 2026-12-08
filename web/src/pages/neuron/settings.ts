import type { OriginFix, PairId, SureFix } from "../../lib/challenges/neuron";
import { PAIRS } from "../../lib/challenges/neuron";
import { chain, output, total, type Activation, type Neuron as State, type Sample } from "../../lib/demos/neuron";
import type { Labelled } from "../../lib/demos/perceptron";
import { fixed as exact } from "../../lib/format";
import { LANG, tr } from "../../lib/i18n";

export const PARTS = [
  { id: "sum", name: tr("Une somme, puis une fonction", "A sum, then a function") },
  { id: "slope", name: tr("La pente qui fait apprendre", "The slope that makes it learn") },
  { id: "learn", name: tr("Apprendre, pas à pas", "Learning, step by step") },
] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  sum: tr("Un neurone multiplie son entrée par un poids, ajoute un biais, puis applique une fonction. Réglez-les et suivez la sortie.",
    "A neuron multiplies its input by a weight, adds a bias, then applies a function. Set them and follow the output."),
  slope: tr("Une seule observation, dont la bonne réponse est 1. La pente de la perte dit dans quel sens, et de combien, corriger la somme z.",
    "A single observation whose right answer is 1. The slope of the loss says which way, and by how much, to correct the sum z."),
  learn: tr("Soixante observations, deux classes qui se mêlent. À chaque passage, les poids et le biais descendent la pente de la perte.",
    "Sixty observations, two classes that overlap. At each epoch, the weights and the bias go down the slope of the loss."),
};
export const FUNCTIONS: [Activation, string][] = [["identity", tr("Aucune", "None")], ["sigmoid", tr("Sigmoïde", "Sigmoid")], ["relu", "ReLU"]];
export const PAIR_OPTIONS = (Object.keys(PAIRS) as PairId[]).map((id): [PairId, string] => [id, PAIRS[id].name]);
export const SURE_OPTIONS: [SureFix, string][] = [["squared", tr("Perte au carré", "Squared loss")], ["longer", tr("Perte au carré, dix fois plus longtemps", "Squared loss, ten times longer")], ["log", tr("Log-loss", "Log loss")]];
export const ORIGIN_OPTIONS: [OriginFix, string][] = [["none", tr("Rien", "Nothing")], ["longer", tr("Dix fois plus de passages", "Ten times more epochs")], ["stride", tr("Un pas dix fois plus grand", "A step ten times larger")], ["bias", tr("Un biais", "A bias")]];

export const FUNCTION = tr("Quelle fonction appliquer ?", "Which function to apply?");
export const WEIGHT = tr("Quel poids donner à l’entrée ?", "What weight to give the input?");
export const BIAS = tr("Quel biais ajouter ?", "What bias to add?");
export const WHERE = tr("Où en est la somme z ?", "Where is the sum z?");
export const PAIR = tr("Quelle fonction et quelle perte ?", "Which function and which loss?");
export const RATE = tr("Quelle taille de pas ?", "How big a step?");
export const SURE = tr("Comment le faire apprendre ?", "How to make it learn?");
export const START = tr("Quel biais au départ ?", "What bias to start with?");
export const ORIGIN = tr("Que changer ?", "What to change?");

/** A number with a fixed count of decimals; what rounds to nothing has no sign. */
export const fixed = (v: number, digits: number) => exact(Number(v.toFixed(digits)) === 0 ? 0 : v, digits);
/** At most two decimals, without trailing zeros. */
export const short = (v: number) => { const text = String(Math.round(v * 100) / 100).replace("-", "−"); return LANG === "en" ? text : text.replace(".", ","); };

/** The first hidden neuron of the forward pass by hand of Session 5, given here a sigmoid and the answer 1. */
export const BY_HAND: { start: State; x: number[] } = { start: { w: [0.5, -1], b: 1 }, x: [1, 2] };
const handStep = (): State => {
  const { delta } = chain("log", "sigmoid", total(BY_HAND.start, BY_HAND.x), 1);
  return { w: BY_HAND.start.w.map((v, i) => v - delta * BY_HAND.x[i]), b: BY_HAND.start.b - delta };
};
const handColumn = (n: State) => [n.w.map(short).join(tr(" ; ", "; ")), short(n.b), short(total(n, BY_HAND.x)), short(output(n, BY_HAND.x, "sigmoid"))];
export const HAND_NAMES = [tr("poids w₁ ; w₂", "weights w₁; w₂"), tr("biais b", "bias b"), tr("somme z", "sum z"), tr("sortie a", "output a")];
export const HAND_BEFORE = handColumn(BY_HAND.start);
export const HAND_AFTER = handColumn(handStep());

/** Observations marked one and nothing, drawn as the two classes of the plane. */
export const drawn = (data: Sample[]): Labelled => ({ points: data.map((d) => d.x), labels: data.map((d) => (d.y === 1 ? 1 : -1)) });

/** The lesson shows a very wrong sum, and a step far too large. */
export const FAR = -8;
export const HUGE_RATE = 30;
