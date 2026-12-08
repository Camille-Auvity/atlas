import { encodePoint } from "../../lib/challenges/net";
import type { Net } from "../../lib/demos/net";
import { tr } from "../../lib/i18n";

export const PARTS = [
  { id: "wave", name: tr("Les plis ReLU", "The ReLU bends") },
  { id: "disk", name: tr("Une frontière courbe", "A curved boundary") },
  { id: "seeds", name: tr("Dix graines", "Ten seeds") },
] as const;
export type Part = (typeof PARTS)[number]["id"];

export const END = Number.MAX_SAFE_INTEGER;
/** Above this (epochs × rows × parameters), one training is too slow to redo on every pointer move. */
export const LIVE = 4e6;
export const ASK: Record<Part, string> = {
  wave: tr("Appuyez sur Lecture : chaque neurone ajoute un pli, et la courbe corail se construit pli après pli. Glissez un point pour voir le réseau suivre.", "Press Play: each neuron adds a bend, and the coral curve builds up bend after bend. Drag a point to watch the network follow."),
  disk: tr("Un réseau sépare ce qu’aucune droite ne sépare. Glissez un client, ou double-cliquez pour en ajouter ou en retirer.", "A network separates what no straight line can. Drag a client, or double-click to add or remove one."),
  seeds: tr("Mêmes données, mêmes réglages : seule la graine change. Cliquez une graine pour la voir en détail.", "Same data, same settings: only the seed changes. Click a seed to see it in detail."),
};

export const HIDDEN = tr("Combien de neurones par couche ?", "How many neurons per layer?");
export const LAYERS = tr("Combien de couches cachées ?", "How many hidden layers?");
export const ACTIVATION = tr("Quelle activation ?", "Which activation?");
export const EQUAL = tr("Quels poids de départ ?", "Which starting weights?");
export const RAW = tr("Quelle échelle pour les entrées ?", "Which scale for the inputs?");
export const EPOCHS = tr("Combien d’époques ?", "How many epochs?");
export const RANGE = tr("Jusqu’où vont les observations ?", "How far do the observations go?");
export const PICK = tr("Quel réseau garder ?", "Which network to keep?");

/** The line along which a first-layer neuron of the 2-D network switches on. */
export function boundary(net: Net, neuron: number, raw: boolean): [number, number][] | null {
  const [w1, w2] = net[0].w[neuron];
  const b = net[0].b[neuron];
  const decode = (u: number) => (raw ? u / 100 : u / Math.sqrt(12) + 0.5);
  const ends = encodePoint([-1, 2], raw);
  if (Math.abs(w2) >= Math.abs(w1)) {
    if (w2 === 0) return null;
    return ends.map((u) => [decode(u), decode(-(b + w1 * u) / w2)]);
  }
  return ends.map((u) => [decode(-(b + w2 * u) / w1), decode(u)]);
}
