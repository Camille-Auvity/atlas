import { useMemo, useRef, useState, type JSX, type MouseEvent, type PointerEvent } from "react";
import { FicheLayers } from "../components/fiche/FicheLayers";
import { Breaking } from "../components/lab/Breaking";
import { Choice, Slider } from "../components/lab/Controls";
import { LossMap } from "../components/lab/LossMap";
import { PlayBar } from "../components/lab/PlayBar";
import { ResultCard } from "../components/lab/ResultCard";
import { useStepper } from "../components/lab/useStepper";
import { Workbench } from "../components/lab/Workbench";
import { cx, cy, dataX, dataY, MINT, nearestPoint, CORAL } from "../components/lab/view";
import { untouched } from "../lib/challenge";
import { LINE, LINE_CHALLENGES } from "../lib/challenges/regression";
import { descentPath, fitLine, lineAt, lineLoss, lineSample, type Line } from "../lib/demos/linear";
import { num } from "../lib/format";
import { tr } from "../lib/i18n";
import { lineReading } from "../lib/readings";
import { svgPoint } from "../lib/svg";
import { useDocumentTitle } from "../lib/useDocumentTitle";
import { LinearLesson } from "./linear/Lesson";
import { LinearMemo } from "./linear/Memo";
import {
  ALPHA_Q, ASK, BETA_Q, CHANGES_OPTIONS, CHANGES_Q, clamp, DROP_OPTIONS, DROP_Q, GUESS, HANDLES, HEIGHT_Q, PARTS, RATE, ROBUST_OPTIONS, ROBUST_Q, SQUARE_OPTIONS, SQUARE_Q, STEPS,
  type Part,
} from "./linear/settings";
import { Challenged, Cloud } from "./linear/views";
import { dmath } from "../lib/dmath";

export default function LinearRegression(): JSX.Element {
  useDocumentTitle(tr("Atlas — Régression linéaire", "Atlas — Linear regression"));

  const [data, setData] = useState(() => ({ seed: LINE.seed, points: lineSample(LINE.seed, LINE.n) }));
  const [part, setPart] = useState<Part>("place");
  const [start, setStart] = useState(GUESS);
  const [squares, setSquares] = useState(true);
  const [answer, setAnswer] = useState(false);
  const [broken, setBroken] = useState(() => untouched(LINE_CHALLENGES));
  const drag = useRef<{ kind: "point" | "handle"; index: number } | null>(null);
  const { points } = data;

  const path = useMemo(() => descentPath(points, start, RATE, STEPS), [points, start]);
  const stepper = useStepper(1, path.length, 160);
  const line = path[stepper.step - 1];
  const best = useMemo(() => fitLine(points), [points]);
  const loss = lineLoss(points, line);
  const floor = lineLoss(points, best);

  /** Makes `next` the line on screen and the start of the next descent. */
  const restart = (next: Line) => {
    stepper.stop();
    setStart(next);
    stepper.go(1);
  };
  const reset = () => {
    setData({ seed: LINE.seed, points: lineSample(LINE.seed, LINE.n) });
    setAnswer(false);
    setSquares(true);
    restart(GUESS);
  };
  const open = (next: Part) => {
    stepper.stop();
    setPart(next);
  };

  const handlers = {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      stepper.stop();
      const [px, py] = svgPoint(event.currentTarget, event);
      const handle = HANDLES.findIndex((x) => dmath.hypot(cx(x) - px, cy(lineAt(line, x)) - py) < 18);
      const index = handle >= 0 ? handle : nearestPoint(points, px, py);
      if (index < 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { kind: handle >= 0 ? "handle" : "point", index };
      setStart(line);
      stepper.go(1);
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const held = drag.current;
      if (!held) return;
      const [px, py] = svgPoint(event.currentTarget, event);
      if (held.kind === "handle") {
        const moved = HANDLES[held.index];
        const fixed = HANDLES[1 - held.index];
        setStart((s) => {
          const anchor = lineAt(s, fixed);
          const b = (clamp(dataY(py), -2.1, 2.1) - anchor) / (moved - fixed);
          return { a: anchor - b * fixed, b };
        });
      } else {
        const to = { x: clamp(dataX(px), -1, 1), y: clamp(dataY(py), -2, 2) };
        setData((d) => ({ ...d, points: d.points.map((p, i) => (i === held.index ? to : p)) }));
      }
    },
    onPointerUp: () => {
      drag.current = null;
    },
    onDoubleClick: (event: MouseEvent<SVGSVGElement>) => {
      stepper.stop();
      const [px, py] = svgPoint(event.currentTarget, event);
      const index = nearestPoint(points, px, py);
      setData((d) => {
        if (index >= 0) return d.points.length > 3 ? { ...d, points: d.points.filter((_, i) => i !== index) } : d;
        return { ...d, points: [...d.points, { x: clamp(dataX(px), -1, 1), y: clamp(dataY(py), -2, 2) }] };
      });
    },
  };

  return (
    <FicheLayers to="/regression-lineaire" title={tr("Régression linéaire", "Linear regression")} minutes={15}
      lead={tr("Posez la droite à la main, puis laissez les moindres carrés faire mieux : la meilleure droite est celle dont les carrés d'erreur couvrent le moins de surface.",
        "Place the line by hand, then let least squares do better: the best line is the one whose squared errors cover the least area.")}
      goals={[
        tr("trouver la droite qui minimise la moyenne des erreurs au carré ;", "find the line that minimizes the mean of the squared errors;"),
        tr("lire R², et savoir ce qu’il ne dit pas ;", "read R², and know what it does not say;"),
        tr("reconnaître un point aberrant, une relation courbe, deux séries qui dérivent, un bruit inégal.", "spot an outlier, a curved relationship, two drifting series, unequal noise."),
      ]}
      needs={[{ to: "/fonctions-de-perte", name: tr("Fonctions de perte", "Loss functions") }]}
      lesson={(go) => <LinearLesson onGo={go} />}
      free={(toChallenges) => (
        <Workbench parts={PARTS} part={part} onPart={open} onBreak={toChallenges} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
          result={
            <ResultCard headline={[tr("Perte de votre droite", "Loss of your line"), num(loss)]} reading={lineReading(loss, floor)}
              figures={[
                [tr("Perte minimale", "Minimum loss"), num(floor), "train"],
                [tr("Pente estimée β̂", "Estimated slope β̂"), num(best.b)],
                ["R²", num(best.r2)],
                [tr("Erreur type classique", "Classical standard error"), num(best.se)],
                [tr("Erreur type de White", "White standard error"), num(best.seWhite)],
              ]} />
          }
          controls={part === "place" ? (
            <>
              <Slider question={ALPHA_Q} value={line.a} output={num(line.a, 2)} min={-2} max={2} step={0.01} ends={["−2", "2"]} onChange={(a) => restart({ ...line, a })} />
              <Slider question={BETA_Q} value={line.b} output={num(line.b, 2)} min={-3} max={3} step={0.01} ends={["−3", "3"]} onChange={(b) => restart({ ...line, b })} />
              <div className="control-block row">
                <button type="button" className="btn small" onClick={() => restart(best)}>{tr("Placer sur les moindres carrés", "Snap to least squares")}</button>
                <button type="button" className="btn small" aria-pressed={answer} onClick={() => setAnswer((v) => !v)}>{answer ? tr("Cacher la réponse", "Hide the answer") : tr("Montrer la réponse", "Show the answer")}</button>
              </div>
              <details className="more">
                <summary>{tr("Un autre réglage", "More settings")}</summary>
                <div className="control-block row">
                  <button type="button" className="btn small" onClick={() => setSquares((v) => !v)}>{squares ? tr("Voir de simples traits", "Show plain lines") : tr("Voir les carrés", "Show the squares")}</button>
                  <button type="button" className="btn small" onClick={() => { stepper.stop(); setData({ seed: data.seed + 1, points: lineSample(data.seed + 1, LINE.n) }); setStart(line); stepper.go(1); }}>{tr("Nouveau tirage", "New draw")}</button>
                  <button type="button" className="btn small" onClick={reset}>{tr("Réinitialiser", "Reset")}</button>
                </div>
              </details>
            </>
          ) : undefined}>
          {part === "place" ? (
            <>
              <p className="hint">{tr("Double-clic pour ajouter ou retirer un point.", "Double-click to add or remove a point.")}</p>
              <Cloud points={points} line={line} squares={squares} rival={answer ? best : undefined} handlers={handlers} handles />
            </>
          ) : (
            <>
              <LossMap points={points} path={path} step={stepper.step} onStart={restart} />
              <div className="legend">
                <span><i style={{ background: MINT }} /><b>{tr("lignes de même perte", "lines of equal loss")}</b></span>
                <span><i style={{ background: CORAL }} /><b>{tr("descente depuis votre droite", "descent from your line")}</b></span>
              </div>
              <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)}
                onForward={() => stepper.go(stepper.step + 1)} onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
                label={`${tr("pas", "step")} ${stepper.step - 1} / ${STEPS}`} />
              <p className="muted small-text">{tr("À chaque pas, α et β bougent dans la direction qui réduit la perte le plus vite (descente de gradient).", "At each step, α and β move in the direction that cuts the loss fastest (gradient descent).")}</p>
            </>
          )}
        </Workbench>
      )}
      challenges={() => (
        <Breaking challenges={LINE_CHALLENGES} state={broken} onState={setBroken}
          stage={(challenge, knobs) => <Challenged challenge={challenge} knobs={knobs} />}
          controls={(challenge, knobs, set) => (
            <>
              {challenge.offers.includes("drop") && <Choice question={DROP_Q} value={knobs.drop} options={DROP_OPTIONS} onChange={(drop) => set({ drop })} />}
              {challenge.offers.includes("height") && (
                <Slider question={HEIGHT_Q} value={knobs.height} output={num(knobs.height, 1)} min={-1.9} max={1.9} step={0.1} ends={[tr("très bas", "very low"), tr("très haut", "very high")]} onChange={(height) => set({ height })} />
              )}
              {challenge.offers.includes("square") && <Choice question={SQUARE_Q} value={knobs.square} options={SQUARE_OPTIONS} onChange={(square) => set({ square })} />}
              {challenge.offers.includes("changes") && <Choice question={CHANGES_Q} value={knobs.changes} options={CHANGES_OPTIONS} onChange={(changes) => set({ changes })} />}
              {challenge.offers.includes("robust") && <Choice question={ROBUST_Q} value={knobs.robust} options={ROBUST_OPTIONS} onChange={(robust) => set({ robust })} />}
            </>
          )} />
      )}
      memo={() => <LinearMemo />} />
  );
}
