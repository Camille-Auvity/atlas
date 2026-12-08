import { useMemo, type JSX } from "react";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY, TEXT } from "../../components/lab/view";
import { descend, gradient, makeDesign, parabolaPath, stepsToShrink, TARGET, worstFactor, type Beta } from "../../lib/demos/descent";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { PARTS, type Settings } from "./settings";

/** The two correlation settings worked in the course, from their eigenvalues. */
const COURSE = [
  { name: tr("Variables peu corrélées", "Weakly correlated features"), big: 1.17, small: 0.83 },
  { name: tr("Variables corrélées à 0,9", "Features correlated at 0.9"), big: 1.9, small: 1.9 / 19.8 },
];

const pair = (b: Beta, digits = 2) => `(${num(b[0], digits)} ; ${num(b[1], digits)})`;
const steps = (n: number) => (Number.isFinite(n) ? tr(`${n} pas`, `${n} ${n === 1 ? "step" : "steps"}`) : tr("jamais", "never"));

/** What lies beyond the lesson, worked from the point and the step left in the workshop: the formula live, the calculation by hand, the speed. */
export function Deeper({ settings }: { settings: Settings }): JSX.Element {
  const plane = settings.part === "plane" || settings.part === "batches";
  const part = plane ? (settings.part as "plane" | "batches") : "step";
  const eta = settings.eta[part];
  const design = useMemo(() => makeDesign(settings.rho, settings.scale), [settings.rho, settings.scale]);
  const rows: (number | Beta)[] = plane ? descend(design, settings.start2, eta, 3) : parabolaPath(settings.start1, eta, 3);
  const slope = (point: number | Beta) => (typeof point === "number" ? 2 * (point - TARGET) : gradient(design, point));
  const show = (v: number | Beta) => (typeof v === "number" ? num(v) : pair(v));
  const source = PARTS.find((p) => p.id === part)!.name;

  return (
    <div className="explain course">
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <p>{tr(<>Le premier pas, avec le départ et le pas de la partie « {source} ».</>, <>The first step, with the start and the step of the “{source}” part.</>)}</p>
        <div className="formula panel">
          <Term expr={<>β<sub>1</sub></>} name={tr("point suivant", "next point")} color={CORAL} value={show(rows[1])} />
          <span>=</span>
          <Term expr={<>β<sub>0</sub></>} name={tr("point de départ", "starting point")} value={show(rows[0])} color={TEXT} />
          <span>−</span>
          <Term expr={<>η</>} name={tr("taille du pas", "step size")} value={num(eta)} color={AMBER} />
          <span>×</span>
          <Term expr={<>∇L(β<sub>0</sub>)</>} name={tr("pente", "slope")} value={show(slope(rows[0]))} color={SKY} />
        </div>
        <p className="muted small-text">
          {plane
            ? tr("Ici L(β) = (1/n)‖y − Xβ‖², de pente −(2/n)Xᵀ(y − Xβ), calculée sur les 400 observations.", "Here L(β) = (1/n)‖y − Xβ‖², with slope −(2/n)Xᵀ(y − Xβ), computed on all 400 observations.")
            : tr("Ici L(b) = (b − 3)², de pente 2(b − 3).", "Here L(b) = (b − 3)², with slope 2(b − 3).")}
        </p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr(<>Les trois premiers pas depuis ce départ{plane ? ", sur les 400 observations" : ""}.</>, <>The first three steps from this start{plane ? ", on all 400 observations" : ""}.</>)}</p>
        <div className="panel hand">
          <table aria-label={tr("Les trois premiers pas", "The first three steps")}>
            <thead><tr><th scope="col">{tr("Pas", "Step")}</th><th scope="col">{tr("point", "point")}</th><th scope="col">{tr("pente", "slope")}</th><th scope="col">{tr("point − η × pente", "point − η × slope")}</th></tr></thead>
            <tbody>
              {[0, 1, 2].map((k) => (
                <tr key={k}>
                  <th scope="row">{k + 1}</th>
                  <td>{show(rows[k])}</td>
                  <td>{show(slope(rows[k]))}</td>
                  <td>{show(rows[k + 1])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>{tr("La vitesse se lit dans les valeurs propres de XᵀX/n. Avec un pas égal à 85 % de 1/λmax, les deux cas du cours donnent :", "The speed shows in the eigenvalues of XᵀX/n. With a step equal to 85% of 1/λmax, the two cases of the course give:")}</p>
        <div className="panel hand">
          <table aria-label={tr("Vitesse selon les valeurs propres", "Speed by eigenvalue")}>
            <thead><tr><th scope="col">{tr("Cas", "Case")}</th><th scope="col">λmax, λmin</th><th scope="col">κ</th><th scope="col">{tr("facteur le plus lent", "slowest factor")}</th><th scope="col">{tr("pour ÷ 1 000", "to divide by 1,000")}</th></tr></thead>
            <tbody>
              {COURSE.map((c) => (
                <tr key={c.name}>
                  <th scope="row">{c.name}</th>
                  <td>{num(c.big, 2)} ; {num(c.small, 2)}</td>
                  <td>{num(c.big / c.small, 1)}</td>
                  <td>{num(worstFactor(0.85 / c.big, c))}</td>
                  <td>{steps(stepsToShrink(0.85 / c.big, c))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
