import { tr } from "../lib/i18n";
import { PenaltyPage, type LabConfig } from "./penalty/PenaltyPage";
import { RidgeLesson } from "./penalty/RidgeLesson";
import { RidgeMemo } from "./penalty/Memo";

const CONFIG: LabConfig = {
  kind: "ridge",
  name: "Ridge",
  title: tr("Régression Ridge (L2)", "Ridge regression (L2)"),
  lead: tr(
    "Ridge fait payer au modèle la taille de ses coefficients. Il accepte un peu de biais pour calmer une courbe qui s'agite.",
    "Ridge makes the model pay for the size of its coefficients. It accepts a little bias to calm a curve that gets restless.",
  ),
  geometryTitle: tr("Pourquoi un cercle ?", "Why a circle?"),
  geometryText: tr(
    "Vue réduite à deux variables (x et x³). Ridge s'arrête là où une ellipse d'erreur touche le cercle.",
    "A reduced view with two features (x and x³). Ridge stops where an error ellipse touches the circle.",
  ),
  goals: [
    tr("Voir pourquoi un modèle trop souple s’agite, et ce que fait la pénalité L2.", "See why an over-flexible model gets restless, and what the L2 penalty does."),
    tr("Lire l’effet de λ : des coefficients qui se resserrent sans jamais s’annuler.", "Read the effect of λ: coefficients that shrink without ever reaching zero."),
    tr("Choisir λ sur des données de test, et savoir ce que Ridge ne répare pas.", "Choose λ on test data, and know what Ridge does not fix."),
  ],
  needs: [{ to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") }],
  minutes: 14,
  exponents: [-5, 3],
  start: 45,
  Lesson: RidgeLesson,
  Memo: RidgeMemo,
};

export default function Ridge() {
  return <PenaltyPage key="ridge" {...CONFIG} />;
}
