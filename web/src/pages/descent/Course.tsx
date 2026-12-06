import { useMemo, type JSX } from "react";
import { Link } from "react-router-dom";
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

/** The course of the notion, worked from the point and the step left in the manipulation. */
export function Course({ settings }: { settings: Settings }): JSX.Element {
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
        <h2>{tr("L'idée en mots simples", "The idea in plain words")}</h2>
        <p>{tr("On descend une vallée dans le brouillard : on ne voit que la pente sous ses pieds. On fait un pas vers le bas, on regarde à nouveau, on recommence. La taille du pas, η, décide de tout.", "You walk down a valley in the fog: all you can see is the slope under your feet. You take a step downhill, look again, and repeat. The size of the step, η, decides everything.")}</p>
        <p>{tr("Avec plusieurs coefficients, la direction la plus raide limite la taille du pas et la direction la plus plate fixe la vitesse. Des variables corrélées ou mal mises à l'échelle creusent une vallée longue et étroite.", "With several coefficients, the steepest direction limits the size of the step and the flattest direction sets the speed. Correlated or badly scaled features carve a long, narrow valley.")}</p>
        <p>{tr("La descente par paquets estime la pente sur un échantillon tiré au hasard : chaque pas coûte bien moins cher, mais il est bruité. Les réseaux de neurones s'entraînent avec Adam, une variante qui adapte le pas de chaque paramètre.", "Batch descent estimates the slope on a randomly drawn sample: each step costs far less, but it is noisy. Neural networks are trained with Adam, a variant that adapts the step of each parameter.")}</p>
      </section>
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
      <section>
        <h2>{tr("À retenir", "Key takeaways")}</h2>
        <ul className="retain">
          <li>{tr("À chaque pas : β ← β − η × pente. La pente indique où la perte monte, on va à l’opposé.", "At each step: β ← β − η × slope. The slope shows where the loss rises, so you go the opposite way.")}</li>
          <li>{tr("Sur (b − 3)², chaque pas multiplie l’écart au minimum par 1 − 2η : au-delà de η = 1, la descente diverge.", "On (b − 3)², each step multiplies the gap to the minimum by 1 − 2η: beyond η = 1, the descent diverges.")}</li>
          <li>{tr("Avec plusieurs coefficients, le pas doit rester sous 1/λmax, et la direction la plus plate fixe la vitesse.", "With several coefficients, the step must stay below 1/λmax, and the flattest direction sets the speed.")}</li>
          <li>{tr("Standardiser les variables évite d’allonger la vallée ; mélanger les observations rend chaque paquet représentatif.", "Standardizing the features keeps the valley from stretching; shuffling the observations makes each batch representative.")}</li>
        </ul>
        <p className="source">
          {tr("Source : Introduction to Machine Learning, séance 5. Données simulées, calculs en JavaScript dans votre navigateur.", "Source: Introduction to Machine Learning, session 5. Simulated data, computed in JavaScript in your browser.")}{" "}
          <Link to="/gradient-et-neurones">{tr("Voir aussi la première fiche sur la descente de gradient", "See also the first entry on gradient descent")}</Link>
        </p>
      </section>
    </div>
  );
}
