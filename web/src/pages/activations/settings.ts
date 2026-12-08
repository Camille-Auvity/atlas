import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { DEPTH, RATES, SCALES } from "../../lib/challenges/activations";
import { DATA, FNS, slopes, start, type Fn } from "../../lib/demos/activations";
import { num, powers } from "../../lib/format";
import { LANG, tr } from "../../lib/i18n";

export const PARTS = [{ id: "shape", name: tr("La forme et la pente", "Shape and slope") }, { id: "layers", name: tr("À travers les couches", "Through the layers") }, { id: "deep", name: tr("Apprendre en profondeur", "Learning in depth") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  shape: tr("Un neurone passe sa somme z dans une fonction. Déplacez z, et lisez la pente : c’est par elle qu’on multiplie l’erreur qui remonte pendant l’apprentissage.",
    "A neuron passes its sum z through a function. Move z, and read the slope: it is what the error coming back up is multiplied by during learning."),
  layers: tr("Avant tout apprentissage, un réseau à plusieurs couches. Regardez ce que chacune reçoit comme pente, de la sortie jusqu’à la première.",
    "Before any learning, a network with several layers. See what slope each one receives, from the output back to the first."),
  deep: tr("Deux cents points dans un carré, à classer « dedans » ou « dehors » d’un disque. Le même réseau est entraîné avec chacune des quatre fonctions. Comparez avec une seule couche cachée.",
    "Two hundred points in a square, to classify as “inside” or “outside” a disc. The same network is trained with each of the four functions. Compare with a single hidden layer."),
};

export const FN = tr("Quelle fonction ?", "Which function?");
export const SUM = tr("Quelle somme reçoit le neurone ?", "What sum does the neuron receive?");
export const LAYERS = tr("Combien de couches cachées ?", "How many hidden layers?");
export const SCALE = tr("Quelle taille pour les poids de départ ?", "How large should the starting weights be?");
export const SIZE = tr("Quelle taille de pas ?", "How large a step?");

export const LABELS: Record<Fn, string> = { sigmoid: tr("Sigmoïde", "Sigmoid"), tanh: "tanh", relu: "ReLU", leaky: tr("ReLU à fuite", "Leaky ReLU") };
/** The names inside a sentence, as the demo writes them in French. */
export const NAME_OF: Record<Fn, string> = { sigmoid: tr("sigmoïde", "sigmoid"), tanh: "tanh", relu: "ReLU", leaky: tr("ReLU à fuite", "leaky ReLU") };
export const COLORS: Record<Fn, string> = { sigmoid: SKY, tanh: AMBER, relu: CORAL, leaky: MINT };
export const OPTIONS = FNS.map((fn): [Fn, string] => [fn, LABELS[fn]]);
export const DEEP = [1, 2, 4, 6, 8];
export const PACES = [...RATES.slice(1), 1];
export const SEED = 5;
/** At this step, one sigmoid layer learns and six do not: what stops them is the depth. */
export const OPENING = { fn: "sigmoid" as Fn, z: 2, depth: 6, scale: 1, deep: 6, pace: 0.3 };
/** The lesson shows a sum far from 0, where the sigmoid is flat. */
export const FAR = 6;
/** A second draw of the starting weights, for the pitfalls. */
export const OTHER = 3;
export { DEPTH, SCALES };

/** A slope: in powers of ten once it is below a thousandth. */
export const steep = (v: number) => (v > 0 && v < 0.001 ? powers(v) : num(v));

/** A setting without needless zeros. */
export const plain = (v: number) => (LANG === "en" ? String(Number(v.toPrecision(3))) : String(Number(v.toPrecision(3))).replace(".", ","));

/** The slope each layer receives at the start, for each function. */
export const startSlopes = (depth: number, scale: number): Record<Fn, number[]> => {
  const found = {} as Record<Fn, number[]>;
  for (const kind of FNS) found[kind] = slopes(start(depth, scale, SEED), DATA, kind);
  return found;
};

export const WHICH: [where: string, choice: string, why: string][] = [
  [tr("Dans les couches cachées, pour commencer", "In the hidden layers, to begin with"), tr("la ReLU", "ReLU"), tr("sa pente vaut 1 quand le neurone répond", "its slope is 1 when the neuron responds")],
  [tr("Des neurones restent à 0", "Some neurons stay at 0"), tr("la ReLU à fuite", "leaky ReLU"), tr("un centième de l’erreur remonte toujours", "a hundredth of the error always comes back up")],
  [tr("Un petit réseau, des variables centrées", "A small network, centered features"), "tanh", tr("des sorties centrées sur 0, des courbes lisses", "outputs centered on 0, smooth curves")],
  [tr("En sortie, deux classes", "At the output, two classes"), tr("la sigmoïde", "the sigmoid"), tr("une probabilité entre 0 et 1", "a probability between 0 and 1")],
  [tr("En sortie, plusieurs classes", "At the output, several classes"), tr("la softmax", "softmax"), tr("des probabilités qui font 100 %", "probabilities that add up to 100%")],
  [tr("En sortie, un nombre à prédire", "At the output, a number to predict"), tr("aucune", "none"), tr("la réponse ne doit pas être bornée", "the answer must not be bounded")],
];

/** The first hidden neuron of the forward pass worked by hand in Session 5 reaches −0,5. */
export const OFF = -0.5;
