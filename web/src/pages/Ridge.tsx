import { PenaltyLab, type LabConfig } from "../components/lab/PenaltyLab";

const CONFIG: LabConfig = {
  kind: "ridge",
  name: "Ridge",
  title: "Régression Ridge (L2)",
  lead: "Ridge fait payer au modèle la taille de ses coefficients. Il accepte un peu de biais pour calmer une courbe qui s'agite.",
  geometryTitle: "Pourquoi un cercle ?",
  geometryText: "Vue réduite à deux variables (x et x³). Ridge s'arrête là où une ellipse d'erreur touche le cercle.",
  idea: (
    <>
      <p>Avec un polynôme de degré 9 et une quinzaine de points, les moindres carrés peuvent passer tout près de chaque observation, quitte à inventer de grands virages entre elles. Ces virages demandent de gros coefficients.</p>
      <p>Ridge ajoute donc une facture : la somme des carrés des coefficients, multipliée par λ. Quand λ monte, les coefficients se resserrent vers zéro sans être annulés pour de bon. C'est la différence avec LASSO.</p>
      <p>Les variables sont standardisées avant le calcul, pour que la pénalité les traite à égalité.</p>
    </>
  ),
  retain: [
    "Ridge ajoute au risque la somme des carrés des coefficients, multipliée par λ.",
    "Quand λ monte, les coefficients se resserrent vers zéro sans jamais s’annuler.",
    "Un peu de biais contre beaucoup moins de variance : λ se choisit par validation croisée.",
    "Les variables sont standardisées avant le calcul, pour que la pénalité les traite à égalité.",
  ],
  exponents: [-5, 3],
  start: 45,
};

export default function Ridge() {
  return <PenaltyLab key="ridge" {...CONFIG} />;
}
