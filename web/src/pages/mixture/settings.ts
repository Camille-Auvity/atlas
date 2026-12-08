import { floorName, FLOORS, MIXED, STARTS } from "../../lib/challenges/mixture";
import { bestOf, SHAPES, TINY, type CovKind, type Fit, type Shape } from "../../lib/demos/mixture";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const START_Q = tr("Quel départ au hasard ?", "Which random start?");
export const COMPONENTS_Q = tr("Combien de composantes ?", "How many components?");
export const SHAPE_Q = tr("Quelle forme de nuages ?", "Which shape of clouds?");
export const KIND_Q = tr("Quelle forme de composantes ?", "Which shape of components?");
export const FLOOR_Q = tr("Combien ajouter à chaque variance ?", "How much to add to each variance?");
export const STARTS_Q = tr("Combien de départs essayer ?", "How many starts to try?");

export const KIND_OPTIONS: [CovKind, string][] = [["spherical", tr("ronde", "round")], ["diagonal", tr("droite, étirée selon les axes", "straight, stretched along the axes")], ["full", tr("libre, étirée et inclinée", "free, stretched and tilted")]];
export const SHAPE_OPTIONS = (Object.keys(SHAPES) as Shape[]).map((s): [Shape, string] => [s, SHAPES[s].name]);
export const FLOOR_OPTIONS: [number, string][] = FLOORS.map((f) => [f, floorName(f)]);
export const STARTS_OPTIONS: [number, string][] = STARTS.map((n) => [n, { 1: tr("un seul", "just one"), 3: tr("trois", "three"), 10: tr("dix", "ten") }[n] ?? String(n)]);

/** A start that reaches the best fit in a handful of rounds, to open on. */
export const OPENING_SEED = 9;
export const share = (v: number) => percentOf(v);

const fits = new Map<number, Fit>();
/** The best of ten random starts for k components on the three groups. */
export const fitFor = (k: number): Fit => {
  let fit = fits.get(k);
  if (!fit) {
    fit = bestOf(MIXED.points, k, "full", TINY, 10);
    fits.set(k, fit);
  }
  return fit;
};

