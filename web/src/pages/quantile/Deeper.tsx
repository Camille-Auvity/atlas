import type { JSX } from "react";
import { Term } from "../../components/lab/Term";
import { CORAL, MINT, SKY, TEXT } from "../../components/lab/view";
import { pointsOf, QUANTILE } from "../../lib/challenges/quantile";
import { lineAt } from "../../lib/demos/linear";
import { fitQuantile, pinball, pinballLoss, shareUnder } from "../../lib/demos/quantile";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { percent } from "./settings";

const POINTS = pointsOf(QUANTILE.seed, QUANTILE.n);

/** What lies beyond the lesson: the idea in plain words, the formula live, and the calculation redone by hand. */
export function Deeper({ tau }: { tau: number }): JSX.Element {
  const line = fitQuantile(POINTS, tau);
  // Six points spread across the chart, to add up the loss by hand.
  const rows = [...POINTS].sort((p, q) => p.x - q.x).filter((_, i) => i % 10 === 4);
  const costs = rows.map((p) => pinball(tau, p.y - lineAt(line, p.x)));
  const touching = POINTS.filter((p) => Math.abs(p.y - lineAt(line, p.x)) < 1e-9).length;
  return (
    <div className="explain course">
      <section>
        <h2>{tr("L’idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("Les moindres carrés cherchent la droite qui rend la somme des erreurs au carré la plus petite : elle passe par la moyenne des y. La régression quantile change seulement le prix de l’erreur : une erreur de e coûte τ × e si le point est au-dessus de la droite, (1 − τ) × e s’il est en dessous. Les deux prix sont égaux à τ = 1/2, et la perte devient la moitié de l’erreur absolue : on obtient la médiane.",
          "Least squares looks for the line that makes the sum of squared errors smallest: it goes through the mean of y. Quantile regression only changes the price of the error: an error of e costs τ × e if the point is above the line, (1 − τ) × e if it is below. The two prices are equal at τ = 1/2, and the loss becomes half the absolute error: that is the median.")}</p>
        <p>{tr("Pourquoi une part τ des points se retrouve sous la droite : si on la monte d’un cran, on gagne τ pour chaque point au-dessus et on perd 1 − τ pour chaque point en dessous. À l’équilibre, la part p des points dessous vérifie (1 − p) × τ = p × (1 − τ), donc p = τ.",
          "Why a share τ of the points ends up under the line: raising it a notch gains τ for each point above it and loses 1 − τ for each point under it. At the balance, the share p of points under it satisfies (1 − p) × τ = p × (1 − τ), so p = τ.")}</p>
        <p>{tr("Pas de formule fermée, comme pour les moindres carrés : la perte est faite de morceaux de droites, et son minimum se trouve à un coin, c’est-à-dire une droite qui passe par deux points (au moins). Ici, on les essaie toutes. Les logiciels utilisent la programmation linéaire, bien plus rapide.",
          "No closed formula, unlike least squares: the loss is made of straight pieces, and its minimum is at a corner, that is a line that goes through two points (at least). Here, all of them are tried. Software uses linear programming, much faster.")}</p>
      </section>
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>ρ<sub>τ</sub>(u) = u × (τ − 1<sub>u&lt;0</sub>)</>} name="τ" value={num(tau, 2)} color={CORAL} />
          <span>,</span>
          <Term expr={<>ŷ = a + b x</>} name={tr("pente b", "slope b")} value={num(line.b, 2)} color={MINT} />
          <span>,</span>
          <Term expr={<>(1/n) Σ ρ<sub>τ</sub>(y<sub>i</sub> − ŷ<sub>i</sub>)</>} name={tr("perte en V", "V-shaped loss")} value={num(pinballLoss(POINTS, line, tau))} color={SKY} />
          <span>,</span>
          <Term expr={<>(1/n) Σ 1<sub>y<sub>i</sub> ≤ ŷ<sub>i</sub></sub></>} name={tr("points dessous", "points under")} value={percent(shareUnder(line, POINTS))} color={TEXT} />
        </div>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redo the calculation by hand")}</h2>
        <p>{tr(`Voici ${rows.length} des ${POINTS.length} points, avec la droite à τ = ${percent(tau)} (a = ${num(line.a, 2)}, b = ${num(line.b, 2)}). Pour chacun : l’erreur u = y − ŷ, puis son coût. La droite passe exactement par ${touching} points, dont l’erreur est nulle.`,
          `Here are ${rows.length} of the ${POINTS.length} points, with the τ = ${percent(tau)} line (a = ${num(line.a, 2)}, b = ${num(line.b, 2)}). For each: the error u = y − ŷ, then its cost. The line goes exactly through ${touching} points, whose error is zero.`)}</p>
        <div className="panel hand">
          <table>
            <thead><tr><th scope="col">x</th><th scope="col">y</th><th scope="col">ŷ</th><th scope="col">u = y − ŷ</th><th scope="col">{tr("côté", "side")}</th><th scope="col">ρ<sub>τ</sub>(u)</th></tr></thead>
            <tbody>
              {rows.map((p, i) => {
                const u = p.y - lineAt(line, p.x);
                return (
                  <tr key={i}>
                    <td>{num(p.x)}</td><td>{num(p.y)}</td><td>{num(lineAt(line, p.x))}</td><td>{num(u)}</td>
                    <td>{u > 0 ? tr(`dessus : × ${num(tau, 2)}`, `above: × ${num(tau, 2)}`) : tr(`dessous : × ${num(1 - tau, 2)}`, `under: × ${num(1 - tau, 2)}`)}</td>
                    <td>{num(costs[i])}</td>
                  </tr>
                );
              })}
              <tr><th scope="row">{tr("Somme de ces points", "Sum of these points")}</th><td colSpan={5}>{costs.map((c) => num(c)).join(" + ")} = {num(costs.reduce((s, c) => s + c, 0))}</td></tr>
              <tr><th scope="row">{tr("Sur les 60 points", "On all 60 points")}</th><td colSpan={5}>{tr(`perte moyenne ${num(pinballLoss(POINTS, line, tau))} ; aucune autre droite ne fait moins.`, `mean loss ${num(pinballLoss(POINTS, line, tau))}; no other line does less.`)}</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
