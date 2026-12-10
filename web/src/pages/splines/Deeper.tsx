import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { CORAL, MINT, SKY, TEXT } from "../../components/lab/view";
import { curveRun, errorText } from "../../lib/challenges/splines";
import { basisAt, fitCurve, type Kind } from "../../lib/demos/splines";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { KIND_NAMES } from "./settings";

const cube = (v: number) => (v > 0 ? v * v * v : 0);

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper({ kind, size }: { kind: Kind; size: number }): JSX.Element {
  const run = curveRun(kind, size);
  // The hand calculation is always the same small spline: a cubic with two knots, six columns.
  const small = fitCurve(run.points, "cubic", 6);
  const [a, b] = small.knots;
  const rows = [...run.points].sort((p, q) => p.x - q.x).slice(0, 5);
  const w = small.weights;
  const sub = ["₀", "₁", "₂", "₃", "₄", "₅"];
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Un polynôme n’est pas un nouveau modèle : c’est la régression linéaire dont on a ajouté des colonnes (x², x³, …). On cherche toujours les coefficients qui rendent la somme des carrés des erreurs la plus petite ; seule la liste des colonnes change. Une spline fait pareil avec d’autres colonnes : pour chaque nœud ξ, la colonne (x − ξ)³₊, nulle à gauche du nœud et qui croît comme un cube à droite.",
          "A polynomial is not a new model: it is a linear regression to which columns (x², x³, …) have been added. We still look for the coefficients that make the sum of squared errors smallest; only the list of columns changes. A spline does the same with other columns: for each knot ξ, the column (x − ξ)³₊, zero to the left of the knot and growing like a cube to the right.")}</p>
        <p>{tr("Pourquoi les splines se tordent moins : la colonne x¹⁵ est presque nulle au centre et grimpe brutalement près des bords, si bien qu’un petit changement de son coefficient déforme les bords. Une colonne (x − ξ)³₊ démarre doucement au nœud : elle donne au modèle de la souplesse là où sont les points, et pas ailleurs. En pratique, on utilise des B-splines, qui ne touchent que quelques morceaux à la fois et sont numériquement bien plus stables.",
          "Why splines twist less: the column x¹⁵ is almost zero in the middle and climbs sharply near the edges, so a small change in its coefficient bends the edges. A column (x − ξ)³₊ starts gently at its knot: it gives the model flexibility where the points are, and not elsewhere. In practice B-splines are used, which touch only a few pieces at a time and are numerically far more stable.")}</p>
        <p>{tr("Une spline naturelle ajoute une contrainte : au-delà des deux nœuds extrêmes, elle est une droite. Avec K nœuds, elle a K coefficients ; une spline cubique avec K nœuds en a K + 4. L’atelier compare les familles à nombre de coefficients égal, pas à nombre de nœuds égal. Les splines cubiques sont aussi une méthode classique d’ajustement des courbes de taux.",
          "A natural spline adds a constraint: beyond the two outer knots, it is a straight line. With K knots, it has K coefficients; a cubic spline with K knots has K + 4. The workshop compares the families with the same number of coefficients, not the same number of knots. Cubic splines are also a classic way of fitting yield curves.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>ŷ(x) = Σ<sub>j</sub> w<sub>j</sub> B<sub>j</sub>(x)</>} name={tr(`${KIND_NAMES[kind]}, coefficients`, `${KIND_NAMES[kind]}, coefficients`)} value={String(run.size)} color={CORAL} />
          <span>,</span>
          <Term expr={<>B<sub>j</sub>(x) = x<sup>j</sup>  ou (x − ξ<sub>k</sub>)³₊</>} name={tr("nœuds", "knots")} value={String(run.fit.knots.length)} color={MINT} />
          <span>,</span>
          <Term expr={<>(1/n) Σ (y<sub>i</sub> − ŷ(x<sub>i</sub>))²</>} name={tr("erreur d’entraînement", "training error")} value={errorText(run.train)} color={SKY} />
          <span>,</span>
          <Term expr={<>(1/200) Σ (y − ŷ(x))²</>} name={tr("erreur sur des points neufs", "error on fresh points")} value={errorText(run.fresh)} color={TEXT} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(<>Une spline cubique à 6 coefficients a deux nœuds, aux quantiles ⅓ et ⅔ des x : ξ₁ = {num(a)} et ξ₂ = {num(b)}. Voici les 5 points les plus à gauche, écrits dans ses 6 colonnes (les deux premières, 1 et x, sont omises). La régression trouve w = ({w.map((v) => num(v, 2)).join(" ; ")}).</>,
          <>A cubic spline of 6 coefficients has two knots, at the ⅓ and ⅔ quantiles of the x: ξ₁ = {num(a)} and ξ₂ = {num(b)}. Here are the 5 leftmost points, written in its 6 columns (the first two, 1 and x, are left out). The regression finds w = ({w.map((v) => num(v, 2)).join("; ")}).</>)}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">x</th><th scope="col">x²</th><th scope="col">x³</th><th scope="col">(x − ξ₁)³₊</th><th scope="col">(x − ξ₂)³₊</th><th scope="col">y</th><th scope="col">ŷ</th></tr></thead>
            <tbody>
              {rows.map((p, i) => (
                <tr key={i}>
                  <td>{num(p.x)}</td><td>{num(p.x * p.x)}</td><td>{num(p.x * p.x * p.x)}</td><td>{num(cube(p.x - a))}</td><td>{num(cube(p.x - b))}</td><td>{num(p.y)}</td><td>{num(small.f(p.x))}</td>
                </tr>
              ))}
              <tr><th scope="row">{tr("Un calcul", "One calculation")}</th><td colSpan={6}>
                ŷ = {basisAt(rows[0].x, "cubic", 6, small.knots).map((v, j) => `${num(w[j], 2)} × ${num(v)}`).join(" + ")} = {num(small.f(rows[0].x))}
              </td></tr>
              <tr><th scope="row">{tr("Les coefficients", "The coefficients")}</th><td colSpan={6}>{w.map((v, j) => `w${sub[j]} = ${num(v, 2)}`).join(" ; ")}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
