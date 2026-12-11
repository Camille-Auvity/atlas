import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, MINT, SKY } from "../../components/lab/view";
import { liftedColumns } from "../../lib/demos/kernels";
import { kernelValue } from "../../lib/demos/svm";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { POINT_A, POINT_B } from "./maps";
import { LiftTable } from "./views";

const GAMMA = 3;
const a = POINT_A;
const b = POINT_B;
const dot = a[0] * b[0] + a[1] * b[1];
const squared = (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]);

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper(): JSX.Element {
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Quand on écrit le problème de la machine à vecteurs de support dans sa forme duale, les points n’y apparaissent que par leurs produits scalaires deux à deux. La frontière finale aussi : elle s’écrit f(x) = Σ αᵢ yᵢ k(xᵢ, x) + b, une somme sur les vecteurs de support seuls, où αᵢ est le poids de chacun.",
          "When the support vector machine problem is written in its dual form, the points only appear through their dot products two by two. The final boundary too: it is written f(x) = Σ αᵢ yᵢ k(xᵢ, x) + b, a sum over the support vectors alone, where αᵢ is the weight of each.")}</p>
        <p>{tr("On peut donc remplacer chaque produit scalaire par une autre fonction de deux points, un noyau, sans rien changer d’autre à la machine. Si ce noyau est une vraie ressemblance (la matrice de tous ses résultats, la matrice de Gram, est symétrique et ne prend jamais de valeur négative en forme quadratique), il vaut un produit scalaire dans un autre espace, souvent bien plus grand.",
          "We can therefore replace each dot product with another function of two points, a kernel, without changing anything else in the machine. If that kernel is a real similarity (the matrix of all its results, the Gram matrix, is symmetric and never takes a negative value as a quadratic form), it equals a dot product in another space, often a much larger one.")}</p>
        <p>{tr(`Pour le noyau polynomial de degré d, cet espace a une colonne par produit possible : ${liftedColumns(2, 2)} colonnes pour d = 2 sur 2 colonnes, ${liftedColumns(5, 10).toLocaleString("fr-FR")} pour d = 5 sur 10. Pour le noyau gaussien, il en a une infinité, et pourtant calculer le noyau ne coûte qu’une distance et une exponentielle : c’est « l’astuce du noyau ».`,
          `For the polynomial kernel of degree d, that space has one column per product term: ${liftedColumns(2, 2)} columns for d = 2 on 2 columns, ${liftedColumns(5, 10).toLocaleString("en-US")} for d = 5 on 10. For the Gaussian kernel, it has infinitely many, and yet computing the kernel only costs a distance and an exponential: that is “the kernel trick”.`)}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p className="muted small-text">{tr(`Deux points, A (${num(a[0], 1)} ; ${num(a[1], 1)}) et B (${num(b[0], 1)} ; ${num(b[1], 1)}), et un noyau gaussien de portée γ = ${GAMMA}.`, `Two points, A (${num(a[0], 1)}; ${num(a[1], 1)}) and B (${num(b[0], 1)}; ${num(b[1], 1)}), and a Gaussian kernel of reach γ = ${GAMMA}.`)}</p>
        <div className="formula panel">
          <Term expr={<>a·b</>} name={tr("produit scalaire", "dot product")} value={num(dot, 2)} color={SKY} />
          <span>,</span>
          <Term expr={<>(1 + a·b)²</>} name={tr("noyau polynomial", "polynomial kernel")} value={num(kernelValue({ kind: "poly", degree: 2 }, a, b), 3)} color={AMBER} />
          <span>,</span>
          <Term expr={<>‖a − b‖²</>} name={tr("distance au carré", "squared distance")} value={num(squared, 2)} color={CORAL} />
          <span>,</span>
          <Term expr={<>exp(−γ‖a − b‖²)</>} name={tr("noyau gaussien", "Gaussian kernel")} value={num(kernelValue({ kind: "rbf", gamma: GAMMA }, a, b), 3)} color={MINT} />
        </div>
        <p className="muted small-text">{tr("Le noyau gaussien vaut 1 pour deux points confondus et tombe vers 0 quand ils s’éloignent ; γ dit à quelle vitesse.", "The Gaussian kernel is 1 for two coincident points and falls towards 0 as they move apart; γ says how fast.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`Pour le noyau polynomial de degré 2, le tableau écrit les ${liftedColumns(2, 2)} colonnes de A et de B : 1, √2·x₁, √2·x₂, x₁², √2·x₁x₂ et x₂². Le produit colonne à colonne s’additionne à (1 + A·B)², sans que la machine ait besoin de ces colonnes.`, `For the polynomial kernel of degree 2, the table writes the ${liftedColumns(2, 2)} columns of A and B: 1, √2·x₁, √2·x₂, x₁², √2·x₁x₂ and x₂². The column-by-column product adds up to (1 + A·B)², without the machine ever needing those columns.`)}</p>
        <LiftTable degree={2} />
      </section>
    </div>
  );
}
