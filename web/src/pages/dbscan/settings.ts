import { GROUP_COLORS, MUTED } from "../../components/lab/view";
import type { Shape } from "../../lib/challenges/dbscan";
import { dbscan, type Kind } from "../../lib/demos/dbscan";
import { percentOf } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";

export const RADIUS = tr("Quel rayon autour de chaque point (ε) ?", "What radius around each point (ε)?");
export const NEIGHBOURS = tr("Combien de voisins pour être au cœur (minPts) ?", "How many neighbors to be at the core (minPts)?");
export const LOOK = tr("Quel point regarder ?", "Which point to look at?");
export const TRY_RADIUS = tr("Quel rayon essayer sur ces formes (ε) ?", "What radius to try on these shapes (ε)?");
export const SHAPE_Q = tr("Quelle forme ont les groupes ?", "What shape are the groups?");
export const SHAPE_OPTIONS: [Shape, string][] = [["crescents", tr("Croissants", "Crescents")], ["rings", tr("Anneaux", "Rings")], ["densities", tr("Densités inégales", "Uneven densities")]];
export const KIND_NAMES: Record<Kind, string> = { core: tr("au cœur", "at the core"), border: tr("au bord", "on the border"), noise: tr("bruit", "noise") };

/** Eight values on a single measure, sorted by hand in the going-further part. */
export const LINE_VALUES = [1, 2, 3, 4.5, 8, 9, 10, 15];
export const HAND = { eps: 1.5, minPts: 3 };
export const HAND_POINTS = LINE_VALUES.map((v) => [v]);
export const HAND_RUN = dbscan(HAND_POINTS, HAND.eps, HAND.minPts);
export const HAND_KIND: Record<Kind, string> = { core: tr("cœur", "core"), border: tr("bord", "border"), noise: tr("bruit", "noise") };

export const percent = (v: number) => percentOf(v);
export const written = (v: number) => v.toLocaleString(LOCALE, { maximumSignificantDigits: 3 });
export const colourOf = (label: number) => (label < 0 ? MUTED : GROUP_COLORS[label % GROUP_COLORS.length]);
/** The radii tried on a shape, from the smallest to the largest the slider offers. */
export const RADII = Array.from({ length: 39 }, (_, i) => Math.round((0.01 + 0.005 * i) * 1000) / 1000);
