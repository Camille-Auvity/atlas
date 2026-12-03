import { PenaltyLab, type LabConfig } from "../components/lab/PenaltyLab";

const CONFIG: LabConfig = {
  kind: "lasso",
  name: "LASSO",
  title: "LASSO (L1)",
  lead: "LASSO fait payer la somme des valeurs absolues. Certains coefficients tombent exactement à zéro : le modèle choisit ses variables.",
  geometryTitle: "Pourquoi un losange ?",
  geometryText: "Vue réduite à deux variables (x et x³). La zone autorisée a des coins posés sur les axes. Montez λ jusqu'à ce que le contact tombe sur l'un d'eux.",
  idea: (
    <>
      <p>La facture de LASSO additionne les tailles des coefficients, sans les mettre au carré. Elle garde un coin en zéro : pour une variable peu utile, la meilleure décision est un coefficient exactement nul.</p>
      <p>Un modèle avec peu de variables est plus facile à expliquer et à entretenir. Mais ici les puissances de x se ressemblent beaucoup, et la sélection change facilement d'un échantillon à l'autre. Les variables gardées ne sont pas « les causes ».</p>
    </>
  ),
  retain: [
    "LASSO pénalise la somme des valeurs absolues : des coefficients tombent exactement à zéro.",
    "Le modèle choisit ses variables, mais cette sélection change facilement d’un échantillon à l’autre.",
    "Les variables gardées ne sont pas « les causes ».",
    "λ se choisit par validation croisée, comme pour Ridge.",
  ],
  exponents: [-4, 0.5],
  start: 50,
};

export default function Lasso() {
  return <PenaltyLab key="lasso" {...CONFIG} />;
}
