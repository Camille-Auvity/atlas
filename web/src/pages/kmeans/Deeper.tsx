import { useState, type JSX } from "react";
import { NumberLine } from "../../components/lab/kmeansCharts";
import { Term } from "../../components/lab/Term";
import { CORAL, GROUP_COLORS } from "../../components/lab/view";
import { lloyd } from "../../lib/demos/kmeans";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import type { Groups } from "./useGroups";
import { dmath } from "../../lib/dmath";

const LINE_POINTS = [1, 2, 3, 8, 10];

/** What lies beyond the lesson: the criterion as a formula, from the groups on screen, and the algorithm redone by hand on five numbers. */
export function Deeper({ groups }: { groups: Groups }): JSX.Element {
  const { frame, points } = groups;
  const [hand, setHand] = useState<[number, number]>([1, 2]);
  const line = lloyd(LINE_POINTS.map((v) => [v]), [[hand[0]], [hand[1]]]);
  const lineFrames = line.frames.slice(1);
  const groupSums = frame.labels
    ? frame.centres.map((c, g) => points.reduce((t, p, i) => (frame.labels![i] === g ? t + p.reduce((u, v, j) => u + dmath.pow(v - c[j], 2), 0) : t), 0))
    : [];

  return (
    <div className="explain course">
      <section>
        <h2>{tr("La formule, en direct", "The formula, live")}</h2>
        <div className="formula panel">
          <Term expr={<>WCSS</>} name={tr("somme des carrés dans les groupes", "sum of squares within the groups")} value={frame.wcss === null ? "–" : num(frame.wcss, 2)} color={CORAL} />
          <span>=</span>
          {frame.labels
            ? groupSums.map((v, g) => <Term key={g} expr={<>Σ ‖x − µ<sub>{g + 1}</sub>‖²</>} name={`${g ? "+ " : ""}${tr("groupe", "group")} ${g + 1}`} value={num(v, 2)} color={GROUP_COLORS[g]} />)
            : <span>{tr("les points ne sont pas encore affectés", "the points are not assigned yet")}</span>}
        </div>
        <p className="muted small-text">{tr("Le centre µ d'un groupe est la moyenne de ses points : c'est le point dont la somme des carrés des distances aux autres est la plus petite. Les groupes sont ceux de la leçon, au demi-tour où vous l’avez laissée.",
          "The center µ of a group is the mean of its points: it is the point whose sum of squared distances to the others is smallest. The groups are those of the lesson, at the half-step where you left it.")}</p>
      </section>
      <section>
        <h2>{tr("Refaire le calcul à la main", "Redoing the calculation by hand")}</h2>
        <p>{tr("Cinq nombres, 1, 2, 3, 8 et 10, et deux centres de départ à placer vous-même.", "Five numbers, 1, 2, 3, 8 and 10, and two starting centers for you to place.")}</p>
        {([0, 1] as const).map((i) => (
          <label key={i} className="slider control-block">
            <span className="slider-label"><span>{tr("Centre de départ", "Starting center")} {i + 1}</span><output>{hand[i]}</output></span>
            <input type="range" min={0} max={12} step={1} value={hand[i]} aria-label={tr(`Centre de départ ${i + 1}`, `Starting center ${i + 1}`)} onChange={(e) => setHand((h) => (i === 0 ? [Number(e.target.value), h[1]] : [h[0], Number(e.target.value)]))} />
          </label>
        ))}
        <NumberLine values={LINE_POINTS} labels={line.labels} centres={line.centres.map((c) => c[0])} />
        <div className="panel hand">
          <table aria-label={tr("k-means à la main", "k-means by hand")}>
            <thead><tr><th scope="col">{tr("Étape", "Step")}</th><th scope="col">{tr("groupe 1", "group 1")}</th><th scope="col">{tr("groupe 2", "group 2")}</th><th scope="col">{tr("centres", "centers")}</th><th scope="col">{tr("critère", "criterion")}</th></tr></thead>
            <tbody>
              {lineFrames.map((f, i) => (
                <tr key={i}>
                  <th scope="row">{f.round} · {f.phase === "assign" ? tr("affecter", "assign") : tr("déplacer", "move")}</th>
                  {[0, 1].map((g) => <td key={g}>{LINE_POINTS.filter((_, n) => f.labels![n] === g).join(", ") || tr("vide", "empty")}</td>)}
                  <td>{f.centres.map((c) => num(c[0], 2)).join(" ; ")}</td>
                  <td>{num(f.wcss!, 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
