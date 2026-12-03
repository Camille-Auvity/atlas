import { PenaltyLab, type LabConfig } from "../components/lab/PenaltyLab";

const CONFIG: LabConfig = {
  kind: "elastic",
  name: "Elastic Net",
  title: "Elastic Net",
  lead: "Elastic Net mélange les deux factures. La part L1 sélectionne, la part L2 stabilise.",
  geometryTitle: "Pourquoi des coins arrondis ?",
  geometryText: "Vue réduite à deux variables (x et x³). Faites glisser α : la zone autorisée passe du cercle au losange.",
  idea: (
    <>
      <p>Elastic Net additionne une pénalité L1, comme LASSO, et une pénalité L2, comme Ridge. Le curseur α règle le mélange : à 1 on retrouve LASSO, à 0 Ridge.</p>
      <p>La part L1 produit encore des zéros exacts. La part L2 rend la solution unique et plus stable, et tend à garder ensemble des variables corrélées au lieu d'en choisir une au hasard.</p>
      <p>En pratique, λ et α se choisissent tous les deux par validation croisée.</p>
    </>
  ),
  retain: [
    "Elastic Net additionne une pénalité L1 et une pénalité L2 ; α règle le mélange.",
    "À α = 1 on retrouve LASSO, à α = 0 Ridge.",
    "La part L1 sélectionne, la part L2 stabilise et garde ensemble les variables corrélées.",
    "λ et α se choisissent tous les deux par validation croisée.",
  ],
  exponents: [-4, 0.5],
  start: 50,
};

export default function ElasticNet() {
  return <PenaltyLab key="elastic" {...CONFIG} />;
}
