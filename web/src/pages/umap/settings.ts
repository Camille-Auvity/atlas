import { GROUP_COLORS } from "../../components/lab/view";
import { localScale } from "../../lib/demos/umap";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { dmath } from "../../lib/dmath";

export const percent = (v: number) => percentOf(v);
export const tenth = (v: number) => percentOf(v, 1);
export const groupColour = (truth: number[]) => (i: number) => GROUP_COLORS[truth[i] % GROUP_COLORS.length];

/** A point with three neighbours at distances 1, 2 and 3, weighed by hand; four are counted, itself included. */
export const HAND = [1, 2, 3];
export const HAND_SCALE = localScale(HAND, dmath.log2(HAND.length + 1));
export const HAND_WEIGHTS = HAND.map((d) => dmath.exp(-(d - HAND_SCALE.rho) / HAND_SCALE.sigma));
/** What the second neighbour gives back, to join both ways into one link. */
export const BACK = 0.3;
export const HAND_LINK = HAND_WEIGHTS[1] + BACK - HAND_WEIGHTS[1] * BACK;

export const FEW_MANY = tr<[string, string]>(["quelques-uns", "beaucoup"], ["a few", "many"]);
export const NONE_WIDE = tr<[string, string]>(["aucune", "large"], ["none", "wide"]);
export const NARROW_WIDE = tr<[string, string]>(["voisinage étroit", "voisinage large"], ["narrow neighborhood", "wide neighborhood"]);
export const NEIGHBOURS = tr("Combien de voisins relier à chaque point ?", "How many neighbors should be linked to each point?");
