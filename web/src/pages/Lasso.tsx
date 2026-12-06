import { PenaltyLab, type LabConfig } from "../components/lab/PenaltyLab";
import { tr } from "../lib/i18n";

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
  idea: tr(
    <>
      <p>La facture de LASSO additionne les tailles des coefficients, sans les mettre au carré. Elle garde un coin en zéro : pour une variable peu utile, la meilleure décision est un coefficient exactement nul.</p>
      <p>Un modèle avec peu de variables est plus facile à expliquer et à entretenir. Mais ici les puissances de x se ressemblent beaucoup, et la sélection change facilement d'un échantillon à l'autre. Les variables gardées ne sont pas « les causes ».</p>
    </>,
    <>
      <p>LASSO’s bill adds up the sizes of the coefficients, without squaring them. It keeps a corner at zero: for a feature that is not very useful, the best decision is a coefficient of exactly zero.</p>
      <p>A model with few features is easier to explain and to maintain. But here the powers of x look a lot alike, and the selection changes easily from one sample to the next. The features that are kept are not “the causes”.</p>
    </>,
  ),
  retain: tr(
    [
      "LASSO pénalise la somme des valeurs absolues : des coefficients tombent exactement à zéro.",
      "Le modèle choisit ses variables, mais cette sélection change facilement d’un échantillon à l’autre.",
      "Les variables gardées ne sont pas « les causes ».",
      "λ se choisit par validation croisée, comme pour Ridge.",
    ],
    [
      "LASSO penalizes the sum of the absolute values: some coefficients drop to exactly zero.",
      "The model chooses its features, but this selection changes easily from one sample to the next.",
      "The features that are kept are not “the causes”.",
      "λ is chosen by cross-validation, as for Ridge.",
    ],
  ),
  exponents: [-4, 0.5],
  start: 50,
};

export default function Lasso() {
  return <PenaltyLab key="lasso" {...CONFIG} />;
}
