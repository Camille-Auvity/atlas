import { useMemo, useState, type JSX } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { ResultCard } from "../components/lab/ResultCard";
import { Workbench } from "../components/lab/Workbench";
import { untouched } from "../lib/challenge";
import { CURVE_CHALLENGES, CURVES, curveRun, errorText, MOST, SIZES } from "../lib/challenges/splines";
import { NOISE, type Kind } from "../lib/demos/splines";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { curveReading } from "../lib/readings";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { SplinesLesson } from "./splines/Lesson";
import { SplinesMemo } from "./splines/Memo";
import { ASK, KIND_OPTIONS, KIND_Q, PARTS, POINTS_Q, SIZE_Q, type Part } from "./splines/settings";
import { Challenged, ErrorChart, Fit } from "./splines/views";

const START = 6;

export default function Splines(): JSX.Element {
  useDocumentTitle(tr("Atlas — Régression polynomiale et splines", "Atlas — Polynomial regression and splines"));

  const [part, setPart] = useState<Part>("fit");
  const [seed, setSeed] = useState(CURVES.seed);
  const [kind, setKind] = useState<Kind>("polynomial");
  const [size, setSize] = useState(START);
  const [truth, setTruth] = useState(true);
  const [broken, setBroken] = useState(() => untouched(CURVE_CHALLENGES));

  const run = useMemo(() => curveRun(kind, size, CURVES.n, seed), [kind, size, seed]);
  const floor = NOISE * NOISE;
  const reset = () => {
    setSeed(CURVES.seed);
    setKind("polynomial");
    setSize(START);
    setTruth(true);
  };

  return (
    <FicheLayers to="/regression-polynomiale" title={tr("Régression polynomiale et splines", "Polynomial regression and splines")} minutes={15}
      lead={tr("Faites suivre une courbe à des points : plus il y a de coefficients, plus elle est souple. Trop peu et elle est raide, trop et elle se tord entre les points ; les splines, des morceaux de cubiques raccordés, se tordent moins.",
        "Make a curve follow points: the more coefficients, the more supple it is. Too few and it is stiff, too many and it twists between the points; splines, pieces of cubics joined together, twist less.")}
      goals={[
        tr("voir qu’un polynôme est une régression linéaire sur des colonnes x², x³, … ;", "see that a polynomial is a linear regression on columns x², x³, …;"),
        tr("reconnaître une courbe trop raide, et une courbe trop souple ;", "recognize a curve that is too stiff, and one that is too supple;"),
        tr("savoir ce que font un polynôme et une spline hors des données.", "know what a polynomial and a spline do outside the data."),
      ]}
      needs={[{ to: "/regression-lineaire", name: tr("Régression linéaire", "Linear regression") }, { to: "/biais-variance", name: tr("Biais et variance", "Bias and variance") }]}
      lesson={(go) => <SplinesLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={setPart} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={
            <ResultCard headline={[tr("Erreur sur des points neufs", "Error on fresh points"), errorText(run.fresh)]}
              reading={curveReading({ size: run.size, points: CURVES.n, train: run.train, fresh: run.fresh, floor })}
              figures={[
                [tr("Erreur d’entraînement", "Training error"), errorText(run.train), "train"],
                [tr("Erreur du bruit seul", "Error of the noise alone"), num(floor, 2)],
                [tr("Coefficients", "Coefficients"), String(run.size)],
                [tr("Nœuds", "Knots"), String(run.fit.knots.length)],
              ]} />
          }
          controls={
            <>
              <Choice question={KIND_Q} value={kind} options={KIND_OPTIONS} onChange={setKind} />
              <Slider question={SIZE_Q} value={size} output={size} min={2} max={MOST} ends={["2", String(MOST)]} onChange={setSize} />
              {part === "fit" && (
                <details className="more">
                  <summary>{tr("Un autre réglage", "More settings")}</summary>
                  <div className="control-block row">
                    <button type="button" className="btn small" aria-pressed={truth} onClick={() => setTruth((v) => !v)}>{truth ? tr("Cacher la vraie courbe", "Hide the true curve") : tr("Montrer la vraie courbe", "Show the true curve")}</button>
                    <button type="button" className="btn small" onClick={() => setSeed((s) => s + 1)}>{tr("Nouveau tirage", "New draw")}</button>
                    <button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
                  </div>
                </details>
              )}
            </>
          }>
          {part === "fit" ? <Fit points={run.points} fit={run.fit} truth={truth} /> : <ErrorChart kind={kind} size={size} seed={seed} onSelect={setSize} />}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={CURVE_CHALLENGES} state={broken} onState={setBroken}
          stage={(_challenge, knobs) => <Challenged knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("kind") && <Choice question={KIND_Q} value={knobs.kind} options={KIND_OPTIONS} onChange={(next) => set({ kind: next })} />}
              {challenge.offers.includes("points") && (
                <Choice question={POINTS_Q} value={knobs.points} options={SIZES.map((n): [number, string] => [n, String(n)])} onChange={(points) => set({ points, size: Math.min(knobs.size, points) })} />
              )}
              {challenge.offers.includes("size") && (
                <Slider question={SIZE_Q} value={Math.min(knobs.size, knobs.points)} output={Math.min(knobs.size, knobs.points)} min={2} max={Math.min(MOST, knobs.points)} ends={["2", String(Math.min(MOST, knobs.points))]} onChange={(next) => set({ size: next })} />
              )}
            </>
          )} />
      )}
      memo={() => <SplinesMemo />} />
  );
}
