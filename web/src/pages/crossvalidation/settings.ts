import { FOLDS, type FoldChoice } from "../../lib/challenges/foundations";
import { tr } from "../../lib/i18n";

export const { seed: SEED, n: N, noise: NOISE } = FOLDS;
export const PARTS = [{ id: "folds", name: tr("Bloc après bloc", "Fold after fold") }, { id: "degree", name: tr("Choisir le degré", "Choose the degree") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  folds: tr("Appuyez sur Lecture : chaque bloc passe en examen pendant que le modèle apprend sur les autres.", "Press Play: each fold takes its turn as the exam while the model learns on the others."),
  degree: tr("Une erreur de validation par degré. Cherchez le plus simple dont le score reste proche du meilleur.", "One validation error per degree. Look for the simplest one whose score stays close to the best."),
};
export const MODES: [FoldChoice, string][] = [["shuffled", tr("Mélangés", "Shuffled")], ["blocked", tr("Contigus", "Contiguous")], ["expanding", tr("Fenêtre croissante", "Growing window")]];
export const MODE_NAMES: Record<FoldChoice, string> = {
  shuffled: tr("blocs mélangés", "shuffled folds"), blocked: tr("blocs contigus", "contiguous folds"), expanding: tr("fenêtre croissante", "growing window"),
};

export const K_Q = tr("En combien de blocs ?", "How many folds?");
export const K_ENDS = tr(["2", "un par point"], ["2", "one per point"]) as [string, string];
export const DEGREE_Q = tr("Quel degré pour la courbe ?", "What degree for the curve?");
export const DEGREE_ENDS = tr(["rigide", "souple"], ["rigid", "flexible"]) as [string, string];
export const MODE_Q = tr("Quels blocs ?", "Which folds?");

export const clamp = (v: number, low: number, high: number) => Math.min(high, Math.max(low, v));
