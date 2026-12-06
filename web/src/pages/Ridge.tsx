import { PenaltyLab, type LabConfig } from "../components/lab/PenaltyLab";
import { tr } from "../lib/i18n";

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
  idea: tr(
    <>
      <p>Avec un polynôme de degré 9 et une quinzaine de points, les moindres carrés peuvent passer tout près de chaque observation, quitte à inventer de grands virages entre elles. Ces virages demandent de gros coefficients.</p>
      <p>Ridge ajoute donc une facture : la somme des carrés des coefficients, multipliée par λ. Quand λ monte, les coefficients se resserrent vers zéro sans être annulés pour de bon. C'est la différence avec LASSO.</p>
      <p>Les variables sont standardisées avant le calcul, pour que la pénalité les traite à égalité.</p>
    </>,
    <>
      <p>With a degree-9 polynomial and about fifteen points, least squares can pass very close to every observation, even if it has to invent big swings between them. Those swings call for large coefficients.</p>
      <p>Ridge therefore adds a bill: the sum of the squared coefficients, multiplied by λ. As λ rises, the coefficients shrink toward zero without being wiped out for good. That is the difference with LASSO.</p>
      <p>The features are standardized before the calculation, so that the penalty treats them equally.</p>
    </>,
  ),
  retain: tr(
    [
      "Ridge ajoute au risque la somme des carrés des coefficients, multipliée par λ.",
      "Quand λ monte, les coefficients se resserrent vers zéro sans jamais s’annuler.",
      "Un peu de biais contre beaucoup moins de variance : λ se choisit par validation croisée.",
      "Les variables sont standardisées avant le calcul, pour que la pénalité les traite à égalité.",
    ],
    [
      "Ridge adds to the risk the sum of the squared coefficients, multiplied by λ.",
      "As λ rises, the coefficients shrink toward zero without ever reaching it.",
      "A little bias for much less variance: λ is chosen by cross-validation.",
      "The features are standardized before the calculation, so that the penalty treats them equally.",
    ],
  ),
  exponents: [-5, 3],
  start: 45,
};

export default function Ridge() {
  return <PenaltyLab key="ridge" {...CONFIG} />;
}
