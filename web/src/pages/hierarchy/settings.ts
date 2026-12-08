import { AMBER, CORAL, GROUP_COLORS, MINT, SKY } from "../../components/lab/view";
import { LINKAGE_NAMES, MERGING } from "../../lib/challenges/hierarchy";
import type { Shape } from "../../lib/challenges/hierarchy";
import { agglomerate, distances, LINKAGES, members, type Linkage, type Merge } from "../../lib/demos/hierarchy";
import { num, percentOf } from "../../lib/format";
import { LOCALE, tr } from "../../lib/i18n";

export const LINK_OPTIONS: [Linkage, string][] = [["single", tr("Simple", "Single")], ["complete", tr("Complet", "Complete")], ["average", tr("Moyen", "Average")], ["ward", "Ward"]];
export const LINK_QUESTION = tr("Comment mesurer la distance entre deux groupes ?", "How should the distance between two groups be measured?");
export const SHAPE_QUESTION = tr("Quelle forme ont les groupes ?", "What shape are the groups?");
export const SHAPE_OPTIONS: [Shape, string][] = [["round", tr("Ronds", "Round")], ["long", tr("Allongés", "Elongated")], ["unequal", tr("Inégaux", "Unequal")]];
export const HEIGHT_QUESTION = tr("À quelle distance couper l’arbre ?", "At what distance should the tree be cut?");
export const DAYS_QUESTION = tr("Combien de jours de rendements observer ?", "How many days of returns should you observe?");
export const SECTOR_COLORS = [SKY, AMBER, CORAL, MINT];
export const STEPS = MERGING.points.length;
/** The tree of the stocks lies between these distances. */
export const FROM = 0.8;
export const TO = 1.25;

/** Four values on a single measure, merged by hand in the going-further part. */
export const HAND = [0, 2, 5, 9.5];
export const HAND_NAMES = ["A", "B", "C", "D"];
export const HAND_DISTANCES = distances(HAND.map((v) => [v]));
export const HAND_TREES = Object.fromEntries(LINKAGES.map((l) => [l, agglomerate(HAND_DISTANCES, l)])) as Record<Linkage, Merge[]>;
/** Between {A, B} and {C, D}, under each link. */
const PAIRS = [0, 1].flatMap((i) => [2, 3].map((j) => HAND_DISTANCES[i][j]));
export const APART = {
  single: Math.min(...PAIRS),
  complete: Math.max(...PAIRS),
  average: PAIRS.reduce((a, b) => a + b, 0) / PAIRS.length,
  ward: Math.SQRT2 * ((HAND[2] + HAND[3]) / 2 - (HAND[0] + HAND[1]) / 2),
};

export const percent = (v: number) => percentOf(v);
export const orDash = (v: number) => (Number.isFinite(v) ? num(v, 2) : "—");
/** A number of any size, written out in full with three significant figures. */
export const written = (v: number) => v.toLocaleString(LOCALE, { maximumSignificantDigits: 3 });
const listed = (names: string[]) => {
  if (names.length < 2) return names[0];
  const last = names[names.length - 1];
  const head = names.slice(0, -1).join(", ");
  return tr(`${head} et ${last}`, names.length > 2 ? `${head}, and ${last}` : `${head} and ${last}`);
};
export const sizes = (labels: number[]) => Array.from({ length: Math.max(...labels) + 1 }, (_, g) => labels.filter((l) => l === g).length);
export const colourOf = (group: number) => GROUP_COLORS[group % GROUP_COLORS.length];

/** What the second merge of the four values brings together, link by link. */
export function secondMerges(): string {
  const groups = new Map<string, string[]>();
  for (const linkage of LINKAGES) {
    const together = listed(members(HAND_TREES[linkage], HAND.length + 1).sort((a, b) => a - b).map((i) => HAND_NAMES[i]));
    groups.set(together, [...(groups.get(together) ?? []), LINKAGE_NAMES[linkage]]);
  }
  return [...groups].map(([together, links]) => tr(`${together} avec le lien ${listed(links)}`, `${together} with the ${listed(links)} linkage`)).join(tr(" ; ", "; "));
}

/** The two closest members of the two groups of each merge made. */
export function madeLinks(done: number): [number, number][] {
  const { points, merges } = MERGING;
  const d = distances(points);
  return merges.slice(0, done).map((m) => {
    const pairs = members(merges, m.a).flatMap((i) => members(merges, m.b).map((j): [number, number] => [i, j]));
    return pairs.reduce((a, b) => (d[b[0]][b[1]] < d[a[0]][a[1]] ? b : a));
  });
}
