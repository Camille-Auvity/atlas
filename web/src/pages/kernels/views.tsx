import type { JSX } from "react";
import { FeaturePlane } from "../../components/lab/FeaturePlane";
import { fx, fy } from "../../components/lab/featureView";
import { HeatCells } from "../../components/lab/HeatCells";
import { SvmChart } from "../../components/lab/svmCharts";
import { AMBER, CORAL, SKY, TEXT } from "../../components/lab/view";
import { ANCHORS, challengeRun, gridRun, scaleRun, shapeRun, similarityField, UNIT, type Anchor, type KernelChallenge, type KernelKnobs } from "../../lib/challenges/kernels";
import { lift, type Kernel, type Shape } from "../../lib/demos/kernels";
import { kernelValue } from "../../lib/demos/svm";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { POINT_A, POINT_B } from "./maps";
import { CS, GAMMAS, percent } from "./settings";

const indices = (support: { index: number }[]) => support.map((s) => s.index);

export function ClassKey({ also }: { also?: JSX.Element }): JSX.Element {
  return (
    <div className="legend">
      <span><i style={{ background: CORAL }} /><b>{tr("classe 1, et son côté de la frontière", "class 1, and its side of the boundary")}</b></span>
      <span><i style={{ background: SKY }} /><b>{tr("classe 0", "class 0")}</b></span>
      <span><i style={{ background: TEXT }} /><b>{tr("cerclé : un vecteur de support", "circled: a support vector")}</b></span>
      {also}
    </div>
  );
}

/** A shape, and the boundary a kernel machine draws through it. */
export function ShapeStage({ shape, kernel, C }: { shape: Shape; kernel: Kernel; C?: number }): JSX.Element {
  const run = shapeRun(shape, kernel, C);
  return (
    <>
      <SvmChart rows={run.rows} field={run.field} support={indices(run.model.support)} margins={false}
        label={tr("Les points d’une forme et la frontière que trace le noyau", "The points of a shape and the boundary the kernel draws")} />
      <ClassKey />
    </>
  );
}

/** The similarity of every point of the plane to a point dropped in it. */
export function SimilarityStage({ kernel, anchor, bare = false }: { kernel: Kernel; anchor: Anchor; bare?: boolean }): JSX.Element {
  const values = similarityField(kernel, anchor);
  const [x, y] = ANCHORS[anchor];
  return (
    <>
      <FeaturePlane label={tr("La ressemblance de chaque point du plan au point posé", "The similarity of each point of the plane to the point dropped")} rows={[]} bare={bare}
        background={<HeatCells values={values} paint={(v) => ({ fill: AMBER, fillOpacity: 0.03 + 0.8 * Math.max(0, v) })} />}>
        <circle cx={fx(x)} cy={fy(y)} r={7} fill={TEXT} stroke="var(--bg)" strokeWidth={2} />
      </FeaturePlane>
      <p className="muted small-text">{tr("Plus c’est ambré, plus le point ressemble à celui posé (le cercle noir), en part de la plus forte ressemblance du plan.", "The more amber, the more the point looks like the one dropped (the black circle), as a share of the highest similarity of the plane.")}</p>
    </>
  );
}

/** The columns a polynomial kernel stands for, for two points, and what their products add up to. */
export function LiftTable({ degree }: { degree: number }): JSX.Element {
  const a = lift(POINT_A, degree);
  const b = lift(POINT_B, degree);
  const kernel = kernelValue({ kind: "poly", degree }, POINT_A, POINT_B);
  return (
    <div className="panel hand">
      <table className="fit">
        <thead><tr><th scope="col" />{a.map((c) => <th key={c.name} scope="col">{c.name}</th>)}<th scope="col">{tr("somme", "sum")}</th></tr></thead>
        <tbody>
          <tr><th scope="row">{tr(`A (${num(POINT_A[0], 1)} ; ${num(POINT_A[1], 1)})`, `A (${num(POINT_A[0], 1)}; ${num(POINT_A[1], 1)})`)}</th>{a.map((c) => <td key={c.name}>{num(c.value, 2)}</td>)}<td /></tr>
          <tr><th scope="row">{tr(`B (${num(POINT_B[0], 1)} ; ${num(POINT_B[1], 1)})`, `B (${num(POINT_B[0], 1)}; ${num(POINT_B[1], 1)})`)}</th>{b.map((c) => <td key={c.name}>{num(c.value, 2)}</td>)}<td /></tr>
          <tr><th scope="row">{tr("A × B, colonne à colonne", "A × B, column by column")}</th>{a.map((c, i) => <td key={c.name}>{num(c.value * b[i].value, 2)}</td>)}<td><b>{num(a.reduce((t, c, i) => t + c.value * b[i].value, 0), 3)}</b></td></tr>
          <tr><th scope="row">{tr(`noyau (1 + A·B)^${degree}`, `kernel (1 + A·B)^${degree}`)}</th><td colSpan={a.length} /><td><b>{num(kernel, 3)}</b></td></tr>
        </tbody>
      </table>
    </div>
  );
}

/** C and γ on the moons, each pair with its error on validation points; the pair kept is marked. */
export function GridStage({ C, gamma, onPick }: { C: number; gamma: number; onPick?: (C: number, gamma: number) => void }): JSX.Element {
  const { cells, chosen } = gridRun();
  const run = shapeRun("moons", { kind: "rbf", gamma }, C);
  return (
    <>
      <div className="panel hand">
        <table className="fit pick-grid">
          <thead><tr><th scope="col">C \ γ</th>{GAMMAS.map((g) => <th key={g} scope="col">{num(g, 1)}</th>)}</tr></thead>
          <tbody>
            {CS.map((c) => (
              <tr key={c}>
                <th scope="row">{num(c, 1)}</th>
                {GAMMAS.map((g) => {
                  const cell = cells.find((k) => k.C === c && k.gamma === g)!;
                  const label = tr(`C = ${num(c, 1)}, γ = ${num(g, 1)} : ${percent(cell.valid, 0)} d’erreur de validation`, `C = ${num(c, 1)}, γ = ${num(g, 1)}: ${percent(cell.valid, 0)} validation error`);
                  return (
                    <td key={g} className={`${c === C && g === gamma ? "picked" : ""} ${cell === chosen ? "kept" : ""}`.trim()}
                      style={{ background: `color-mix(in srgb, var(--coral) ${Math.round(Math.min(1, cell.valid / 0.15) * 70)}%, transparent)` }}>
                      {onPick ? <button type="button" aria-label={label} onClick={() => onPick(c, g)}>{percent(cell.valid, 0)}</button> : <span title={label}>{percent(cell.valid, 0)}</span>}
                      {cell === chosen && <b className="kept-mark" aria-label={tr("couple retenu", "pair kept")}>✓</b>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted small-text">{tr("Erreur sur 100 points de validation, pour chaque couple. ✓ : le couple que la validation retient. Cadre : le couple que vous regardez.", "Error on 100 validation points, for each pair. ✓: the pair validation keeps. Frame: the pair you are looking at.")}</p>
      <SvmChart rows={run.rows} field={run.field} support={indices(run.model.support)} margins={false}
        label={tr("Les deux lunes et la frontière du couple choisi", "The two moons and the boundary of the pair chosen")} />
      <ClassKey />
    </>
  );
}

/** The moons with one column written in big units, with the columns as they are or on the same scale. */
export function ScaleStage({ scaled }: { scaled: boolean }): JSX.Element {
  const run = scaleRun(scaled);
  return (
    <>
      <SvmChart rows={run.rows} field={run.field} support={indices(run.model.support)} margins={false}
        label={tr("Les deux lunes dont une colonne est écrite en grandes unités, et la frontière", "The two moons with one column written in big units, and the boundary")} />
      <ClassKey />
      <p className="muted small-text">{tr(`Le plan est dessiné dans les unités d’origine ; la seconde colonne est écrite ${UNIT} fois plus grande avant que le noyau ne mesure une distance.`, `The plane is drawn in the original units; the second column is written ${UNIT} times larger before the kernel measures a distance.`)}</p>
    </>
  );
}

/** The chart of a broken machine. */
export function Challenged({ challenge, knobs }: { challenge: KernelChallenge; knobs: KernelKnobs }): JSX.Element {
  const run = challengeRun(challenge.id, knobs);
  return (
    <>
      <SvmChart rows={run.rows} field={run.field} support={indices(run.model.support)} margins={false}
        label={tr("Les points et la frontière de la machine à réparer", "The points and the boundary of the machine to fix")} />
      <ClassKey />
    </>
  );
}
