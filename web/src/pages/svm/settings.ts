import { BORROWERS } from "../../lib/challenges/knn";
import { fitGaussian, gaussianError } from "../../lib/demos/bayes";
import { errorsByK } from "../../lib/demos/knn";
import { percentOf } from "../../lib/format";
import { tr } from "../../lib/i18n";

export const PARTS = [{ id: "margin", name: tr("La marge", "The margin") }, { id: "soft", name: tr("La souplesse (C)", "Softness (C)") }, { id: "kernel", name: tr("L’astuce du noyau", "The kernel trick") }] as const;
export type Part = (typeof PARTS)[number]["id"];
export const ASK: Record<Part, string> = {
  margin: tr("Entre deux classes, la machine cherche la bande vide la plus large. Placez un client de plus : la droite bouge-t-elle ?", "Between two classes, the machine looks for the widest empty strip. Place one more client: does the line move?"),
  soft: tr("Ici les deux groupes se mêlent : aucune bande ne peut rester vide. Réglez le prix d’une intrusion, C.", "Here the two groups mix: no strip can stay empty. Set the price of an intrusion, C."),
  kernel: tr("Les défauts forment un disque, qu’aucune droite ne peut isoler. Un noyau mesure autrement la ressemblance entre deux clients.", "The defaults form a disk that no straight line can isolate. A kernel measures the similarity between two clients differently."),
};

export const NEIGHBOURS = 15;
export const FIRST_CLIENT: [number, number] = [0.8, 0.75];
/** A client right on the edge of the strip, who makes it narrower. */
export const EDGE_CLIENT: [number, number] = [0.53, 0.53];
export const FIRST_GAMMA = 0.3;
export const FINE_WEIGHT = 6;

export const percent = (v: number, digits = 1) => percentOf(v, digits);
export const NEIGHBOURS_ERROR = errorsByK(BORROWERS.train, BORROWERS.test, [NEIGHBOURS])[0];
export const BELLS_ERROR = gaussianError(fitGaussian(BORROWERS.train), BORROWERS.test);
export const indices = (support: { index: number }[]) => support.map((s) => s.index);

export const FAULT_Q = tr("Votre client a-t-il fait défaut ?", "Did your client default?");
export const X1_Q = tr("Première caractéristique de votre client (x₁)", "First feature of your client (x₁)");
export const X2_Q = tr("Seconde caractéristique (x₂)", "Second feature (x₂)");
export const PRICE_Q = tr("Quel prix faire payer une intrusion (C) ?", "What price to charge for an intrusion (C)?");
export const PRICE_ENDS: [string, string] = tr(["presque rien", "très cher"], ["almost nothing", "very expensive"]);
export const REACH_Q = tr("Jusqu’où porte la ressemblance (γ) ?", "How far does similarity reach (γ)?");
export const REACH_ENDS: [string, string] = tr(["loin", "tout près"], ["far", "very close"]);
export const COMPARE_Q = tr("Comment comparer deux clients ?", "How to compare two clients?");
export const WEIGHT_Q = tr("Combien de fois plus cher un défaut qui s’introduit ?", "How many times more expensive is a default that gets in?");
