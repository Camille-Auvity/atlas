import { PenaltyLab, type LabConfig } from "../components/lab/PenaltyLab";
import { tr } from "../lib/i18n";

const CONFIG: LabConfig = {
  kind: "elastic",
  name: "Elastic Net",
  title: "Elastic Net",
  lead: tr(
    "Elastic Net mélange les deux factures. La part L1 sélectionne, la part L2 stabilise.",
    "Elastic Net blends the two bills. The L1 part selects, the L2 part stabilizes.",
  ),
  geometryTitle: tr("Pourquoi des coins arrondis ?", "Why rounded corners?"),
  geometryText: tr(
    "Vue réduite à deux variables (x et x³). Faites glisser α : la zone autorisée passe du cercle au losange.",
    "A reduced view with two features (x and x³). Drag α: the allowed region goes from the circle to the diamond.",
  ),
  idea: tr(
    <>
      <p>Elastic Net additionne une pénalité L1, comme LASSO, et une pénalité L2, comme Ridge. Le curseur α règle le mélange : à 1 on retrouve LASSO, à 0 Ridge.</p>
      <p>La part L1 produit encore des zéros exacts. La part L2 rend la solution unique et plus stable, et tend à garder ensemble des variables corrélées au lieu d'en choisir une au hasard.</p>
      <p>En pratique, λ et α se choisissent tous les deux par validation croisée.</p>
    </>,
    <>
      <p>Elastic Net adds an L1 penalty, as in LASSO, and an L2 penalty, as in Ridge. The α slider sets the mix: at 1 you get LASSO back, at 0 Ridge.</p>
      <p>The L1 part still produces exact zeros. The L2 part makes the solution unique and more stable, and tends to keep correlated features together instead of picking one at random.</p>
      <p>In practice, λ and α are both chosen by cross-validation.</p>
    </>,
  ),
  retain: tr(
    [
      "Elastic Net additionne une pénalité L1 et une pénalité L2 ; α règle le mélange.",
      "À α = 1 on retrouve LASSO, à α = 0 Ridge.",
      "La part L1 sélectionne, la part L2 stabilise et garde ensemble les variables corrélées.",
      "λ et α se choisissent tous les deux par validation croisée.",
    ],
    [
      "Elastic Net adds an L1 penalty and an L2 penalty; α sets the mix.",
      "At α = 1 you get LASSO back, at α = 0 Ridge.",
      "The L1 part selects, the L2 part stabilizes and keeps correlated features together.",
      "λ and α are both chosen by cross-validation.",
    ],
  ),
  exponents: [-4, 0.5],
  start: 50,
};

export default function ElasticNet() {
  return <PenaltyLab key="elastic" {...CONFIG} />;
}
