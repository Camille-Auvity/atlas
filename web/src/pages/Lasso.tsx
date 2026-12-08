import { tr } from "../lib/i18n";
import { PenaltyPage, type LabConfig } from "./penalty/PenaltyPage";
import { LassoLesson } from "./penalty/LassoLesson";
import { LassoMemo } from "./penalty/Memo";

const CONFIG: LabConfig = {
  kind: "lasso",
  name: "LASSO",
  title: "LASSO (L1)",
  lead: tr(
    "LASSO fait payer la somme des valeurs absolues. Certains coefficients tombent exactement à zéro : le modèle choisit ses variables.",
    "LASSO charges for the sum of the absolute values. Some coefficients drop to exactly zero: the model chooses its features.",
  ),
  geometryTitle: tr("Pourquoi un losange ?", "Why a diamond?"),
  geometryText: tr(
    "Vue réduite à deux variables (x et x³). La zone autorisée a des coins posés sur les axes. Montez λ jusqu'à ce que le contact tombe sur l'un d'eux.",
    "A reduced view with two features (x and x³). The allowed region has corners sitting on the axes. Raise λ until the contact lands on one of them.",
  ),
  goals: [
    tr("Comprendre pourquoi la pénalité L1 a un coin en zéro et annule des coefficients.", "Understand why the L1 penalty has a corner at zero and cancels coefficients."),
    tr("Lire la sélection de variables sur le chemin des coefficients.", "Read the feature selection on the path of the coefficients."),
    tr("Savoir que cette sélection change d’un échantillon à l’autre.", "Know that this selection changes from one sample to the next."),
  ],
  needs: [{ to: "/ridge", name: tr("Ridge (L2)", "Ridge (L2)") }],
  minutes: 13,
  exponents: [-4, 0.5],
  start: 50,
  Lesson: LassoLesson,
  Memo: LassoMemo,
};

export default function Lasso() {
  return <PenaltyPage key="lasso" {...CONFIG} />;
}
