import { useMemo, type JSX } from "react";
import { Link } from "react-router-dom";
import { Term } from "../../components/lab/Term";
import { AMBER, CORAL, SKY, TEXT } from "../../components/lab/view";
import { descend, gradient, makeDesign, parabolaPath, stepsToShrink, TARGET, worstFactor, type Beta } from "../../lib/demos/descent";
import { fr } from "../../lib/format";
import { PARTS, type Settings } from "./settings";

/** The two correlation settings worked in the course, from their eigenvalues. */
const COURSE = [
  { name: "Variables peu corrélées", big: 1.17, small: 0.83 },
  { name: "Variables corrélées à 0,9", big: 1.9, small: 1.9 / 19.8 },
];

const pair = (b: Beta, digits = 2) => `(${fr(b[0], digits)} ; ${fr(b[1], digits)})`;
const steps = (n: number) => (Number.isFinite(n) ? `${n} pas` : "jamais");

/** The course of the notion, worked from the point and the step left in the manipulation. */
export function Course({ settings }: { settings: Settings }): JSX.Element {
  const plane = settings.part === "plane" || settings.part === "batches";
  const part = plane ? (settings.part as "plane" | "batches") : "step";
  const eta = settings.eta[part];
  const design = useMemo(() => makeDesign(settings.rho, settings.scale), [settings.rho, settings.scale]);
  const rows: (number | Beta)[] = plane ? descend(design, settings.start2, eta, 3) : parabolaPath(settings.start1, eta, 3);
  const slope = (point: number | Beta) => (typeof point === "number" ? 2 * (point - TARGET) : gradient(design, point));
  const show = (v: number | Beta) => (typeof v === "number" ? fr(v) : pair(v));
  const source = PARTS.find((p) => p.id === part)!.name;

  return (
    <div className="explain course">
      <section>
        <h2>L'idée en mots simples</h2>
        <p>On descend une vallée dans le brouillard : on ne voit que la pente sous ses pieds. On fait un pas vers le bas, on regarde à nouveau, on recommence. La taille du pas, η, décide de tout.</p>
        <p>Avec plusieurs coefficients, la direction la plus raide limite la taille du pas et la direction la plus plate fixe la vitesse. Des variables corrélées ou mal mises à l'échelle creusent une vallée longue et étroite.</p>
        <p>La descente par paquets estime la pente sur un échantillon tiré au hasard : chaque pas coûte bien moins cher, mais il est bruité. Les réseaux de neurones s'entraînent avec Adam, une variante qui adapte le pas de chaque paramètre.</p>
      </section>
      <section>
        <h2>La formule, en direct</h2>
        <p>Le premier pas, avec le départ et le pas de la partie « {source} ».</p>
        <div className="formula panel">
          <Term expr={<>β<sub>1</sub></>} name="point suivant" color={CORAL} value={show(rows[1])} />
          <span>=</span>
          <Term expr={<>β<sub>0</sub></>} name="point de départ" value={show(rows[0])} color={TEXT} />
          <span>−</span>
          <Term expr={<>η</>} name="taille du pas" value={fr(eta)} color={AMBER} />
          <span>×</span>
          <Term expr={<>∇L(β<sub>0</sub>)</>} name="pente" value={show(slope(rows[0]))} color={SKY} />
        </div>
        <p className="muted small-text">
          {plane
            ? "Ici L(β) = (1/n)‖y − Xβ‖², de pente −(2/n)Xᵀ(y − Xβ), calculée sur les 400 observations."
            : "Ici L(b) = (b − 3)², de pente 2(b − 3)."}
        </p>
      </section>
      <section>
        <h2>Refaire le calcul à la main</h2>
        <p>Les trois premiers pas depuis ce départ{plane ? ", sur les 400 observations" : ""}.</p>
        <div className="panel hand">
          <table aria-label="Les trois premiers pas">
            <thead><tr><th scope="col">Pas</th><th scope="col">point</th><th scope="col">pente</th><th scope="col">point − η × pente</th></tr></thead>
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
        <p>La vitesse se lit dans les valeurs propres de XᵀX/n. Avec un pas égal à 85 % de 1/λmax, les deux cas du cours donnent :</p>
        <div className="panel hand">
          <table aria-label="Vitesse selon les valeurs propres">
            <thead><tr><th scope="col">Cas</th><th scope="col">λmax, λmin</th><th scope="col">κ</th><th scope="col">facteur le plus lent</th><th scope="col">pour ÷ 1 000</th></tr></thead>
            <tbody>
              {COURSE.map((c) => (
                <tr key={c.name}>
                  <th scope="row">{c.name}</th>
                  <td>{fr(c.big, 2)} ; {fr(c.small, 2)}</td>
                  <td>{fr(c.big / c.small, 1)}</td>
                  <td>{fr(worstFactor(0.85 / c.big, c))}</td>
                  <td>{steps(stepsToShrink(0.85 / c.big, c))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>À retenir</h2>
        <ul className="retain">
          <li>À chaque pas : β ← β − η × pente. La pente indique où la perte monte, on va à l’opposé.</li>
          <li>Sur (b − 3)², chaque pas multiplie l’écart au minimum par 1 − 2η : au-delà de η = 1, la descente diverge.</li>
          <li>Avec plusieurs coefficients, le pas doit rester sous 1/λmax, et la direction la plus plate fixe la vitesse.</li>
          <li>Standardiser les variables évite d’allonger la vallée ; mélanger les observations rend chaque paquet représentatif.</li>
        </ul>
        <p className="source">
          Source : Introduction to Machine Learning, séance 5. Données simulées, calculs en JavaScript dans votre navigateur.{" "}
          <Link to="/gradient-et-neurones">Voir aussi la première fiche sur la descente de gradient</Link>
        </p>
      </section>
    </div>
  );
}
