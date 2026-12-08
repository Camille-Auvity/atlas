import { SPLIT, type SplitMode } from "../../lib/challenges/foundations";
import { chronologicalSplit, randomSplit } from "../../lib/demos/foundations";
import type { Point } from "../../lib/demos/penalized";
import { tr } from "../../lib/i18n";

export const { seed: SEED, n: N, noise: NOISE, splits: SPLITS } = SPLIT;

export const PARTS = [{ id: "judge", name: tr("Juger sur du neuf", "Judge on new data") }, { id: "splits", name: tr("Le hasard du découpage", "The luck of the split") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  judge: tr("Montez le degré et regardez les deux erreurs. Cliquez un point pour le changer de camp, glissez-le pour le déplacer.", "Raise the degree and watch the two errors. Click a point to move it to the other side, drag it to move it."),
  splits: tr("Mêmes données, même modèle : seuls changent les points tirés pour le test. Appuyez sur Lecture.", "Same data, same model: only the points drawn for the test change. Press Play."),
};

export const DEGREE_Q = tr("Quel degré pour la courbe ?", "What degree for the curve?");
export const DEGREE_ENDS = tr(["rigide", "souple"], ["rigid", "flexible"]) as [string, string];
export const HELD_Q = tr("Combien de points mis de côté ?", "How many points set aside?");
export const HELD_ENDS = tr(["peu", "beaucoup"], ["few", "many"]) as [string, string];
export const MODE_Q = tr("Comment découper ?", "How to split?");
export const MODES: [SplitMode, string][] = [["random", tr("Aléatoire", "Random")], ["chrono", tr("Chronologique", "Chronological")]];
export const LEAK_Q = tr("Sur quels points mesurer ?", "On which points to measure?");
export const LEAKS: [boolean, string][] = [[true, tr("d’entraînement", "training")], [false, tr("mis de côté", "set aside")]];

export const split = (points: Point[], mode: SplitMode, held: number, seed: number) =>
  mode === "chrono" ? chronologicalSplit(points, held) : randomSplit(points.length, held, seed);
