import { useMemo, useState, type JSX } from "react";
import { BowlPlot, LogLines, ParabolaPlot } from "../../components/lab/descentCharts";
import { PlayBar } from "../../components/lab/PlayBar";
import { ResultCard } from "../../components/lab/ResultCard";
import { useStepper } from "../../components/lab/useStepper";
import { Workbench } from "../../components/lab/Workbench";
import { AMBER, CORAL, MINT, MUTED } from "../../components/lab/view";
import { descend, distance, eigen, makeDesign, parabola, parabolaPath, regime, stepsToShrink, stochastic, TARGET } from "../../lib/demos/descent";
import { EPOCHS, STEPS } from "../../lib/demos/descentChallenges";
import { num } from "../../lib/format";
import { tr } from "../../lib/i18n";
import { batchReading, parabolaReading, planeReading, walkReading } from "../../lib/readings";
import { BatchChoice, DecayChoice, EtaSlider, OrderChoice, RhoSlider, ScaleChoice } from "./controls";
import { GENTLE, PARTS, START, type Part, type Settings } from "./settings";

const END = Number.MAX_SAFE_INTEGER;
const FRAMES = 100;
const PERIOD: Record<Part, number> = { walk: 450, step: 450, plane: 160, batches: 90 };
const LENGTH: Record<Part, number> = { walk: STEPS.parabola, step: STEPS.parabola, plane: STEPS.bowl, batches: FRAMES };
const ASK: Record<Part, string> = {
  walk: tr("Appuyez sur Lecture, ou avancez pas à pas. Le trait ambre montre la pente : le point part toujours à l’opposé.", "Press Play, or move forward one step at a time. The amber line shows the slope: the point always heads the opposite way."),
  step: tr("Un seul réglage : le pas. Cherchez celui qui arrive le plus vite, puis celui qui n’arrive jamais.", "A single setting: the step. Look for the one that arrives fastest, then the one that never arrives."),
  plane: tr("Deux coefficients : la perte devient une vallée, vue de dessus. Changez la corrélation et regardez le chemin.", "Two coefficients: the loss becomes a valley, seen from above. Change the correlation and watch the path."),
  batches: tr("La pente est estimée sur quelques observations. Comparez le chemin corail, par paquets, au gris, sur les 400.", "The slope is estimated on a few observations. Compare the coral path, in batches, with the gray one, on all 400."),
};

const size = (v: number) => (Number.isFinite(v) && v < 1e6 ? num(v) : tr("explose", "blows up"));
const steps = (n: number) => (Number.isFinite(n) ? tr(`${n} pas`, `${n} ${n === 1 ? "step" : "steps"}`) : tr("jamais", "never"));

/** The manipulation, in four parts: one chart and one or two settings at a time. */
export function Manipulate({ settings, onSettings, onBreak }: {
  settings: Settings; onSettings: (next: Settings) => void; onBreak: () => void;
}): JSX.Element {
  const { part, start1, start2, rho, scale, batch, decay, sorted } = settings;
  const eta = part === "walk" ? GENTLE : settings.eta[part];
  const [curve, setCurve] = useState(false);

  const design = useMemo(() => makeDesign(rho, scale), [rho, scale]);
  const axes = useMemo(() => eigen(design.A), [design]);
  const flat = part === "walk" || part === "step";
  const line = useMemo(() => parabolaPath(start1, flat ? eta : GENTLE, STEPS.parabola), [start1, flat, eta]);
  const plane = useMemo(() => descend(design, start2, settings.eta.plane, STEPS.bowl), [design, start2, settings.eta.plane]);
  const noisy = useMemo(
    () => stochastic(design, start2, { batch, eta: settings.eta.batches, epochs: EPOCHS, decay, sorted }),
    [design, start2, batch, settings.eta.batches, decay, sorted],
  );
  const full = useMemo(() => stochastic(design, start2, { batch: design.x.length, eta: settings.eta.batches, epochs: EPOCHS }), [design, start2, settings.eta.batches]);

  // The first part waits for Play; the others show where the settings lead.
  const stepper = useStepper(part === "walk" ? 1 : END, LENGTH[part] + 1, PERIOD[part]);
  const frame = stepper.step - 1;
  const taken = part === "batches" ? Math.round((frame / FRAMES) * (noisy.path.length - 1)) : 0;
  const epoch = taken / noisy.perEpoch;
  const wholeEpoch = Math.min(EPOCHS, Math.floor(epoch + 1e-9));
  const b = line[Math.min(frame, STEPS.parabola)];
  const beta = plane[Math.min(frame, STEPS.bowl)];
  const factor = 1 - 2 * eta;

  /** After a change, the first part waits to be walked again; the others show where it leads. */
  const show = (next: Part) => {
    if (next === "walk") stepper.go(1);
    else stepper.end();
  };
  const change = (next: Partial<Settings>) => {
    onSettings({ ...settings, ...next });
    show(part);
  };
  const setEta = (value: number) => {
    if (part !== "walk") change({ eta: { ...settings.eta, [part]: value } });
  };
  const open = (next: Part) => {
    onSettings({ ...settings, part: next });
    setCurve(false);
    show(next);
  };
  const reset = () => {
    onSettings({ ...START, part });
    setCurve(false);
    show(part);
  };

  return (
    <Workbench parts={PARTS} part={part} onPart={open} onBreak={onBreak} breakLabel={tr("Passer aux défis", "Go to the challenges")} ask={ASK[part]}
      controls={
        <>
            {part === "step" && <EtaSlider value={eta} onChange={setEta} />}
            {part === "plane" && (
              <>
                <EtaSlider value={eta} onChange={setEta} />
                <RhoSlider value={rho} onChange={(v) => change({ rho: v })} />
                <details className="more">
                  <summary>{tr("Un autre réglage", "Another setting")}</summary>
                  <ScaleChoice value={scale} onChange={(v) => change({ scale: v })} />
                </details>
              </>
            )}
            {part === "batches" && (
              <>
                <BatchChoice value={batch} onChange={(v) => change({ batch: v })} />
                <DecayChoice value={decay} onChange={(v) => change({ decay: v })} />
                <details className="more">
                  <summary>{tr("Les autres réglages", "The other settings")}</summary>
                  <div className="control-block"><EtaSlider value={eta} onChange={setEta} /></div>
                  <RhoSlider value={rho} onChange={(v) => change({ rho: v })} />
                  <ScaleChoice value={scale} onChange={(v) => change({ scale: v })} />
                  <OrderChoice value={sorted} onChange={(v) => change({ sorted: v })} />
                </details>
              </>
            )}
        </>
      }
      result={
        <>
          {part === "walk" && (
            <ResultCard headline={[tr(`b après ${frame} pas`, `b after ${frame} ${frame === 1 ? "step" : "steps"}`), num(b, 3)]} reading={walkReading(frame, b, eta)}
              figures={[
                [tr("Pente en ce point", "Slope at this point"), num(2 * (b - TARGET), 2)],
                [tr("Prochain pas", "Next step"), num(-eta * 2 * (b - TARGET), 2)],
                [tr("Perte (b − 3)²", "Loss (b − 3)²"), num(parabola(b)), "train"],
              ]} />
          )}
          {part === "step" && (
            <ResultCard headline={[tr(`b après ${frame} pas`, `b after ${frame} ${frame === 1 ? "step" : "steps"}`), num(b, 3)]} reading={parabolaReading(b, factor)}
              figures={[
                [tr("Perte (b − 3)²", "Loss (b − 3)²"), num(parabola(b)), "train"],
                [tr("Facteur 1 − 2η", "Factor 1 − 2η"), num(factor)],
                [tr("Descente", "Descent"), regime(factor)],
              ]} />
          )}
          {part === "plane" && (
            <ResultCard wide headline={[tr("Distance à la solution", "Distance to the solution"), size(distance(beta, design.best))]}
              reading={planeReading(eta, 1 / axes.big, distance(beta, design.best), distance(start2, design.best))}
              figures={[
                [tr("Pas maximal 1/λmax", "Maximum step 1/λmax"), num(1 / axes.big)],
                [tr("Conditionnement κ", "Condition number κ"), num(axes.big / axes.small, 1)],
                [tr("Pour être 1 000 fois plus près", "To get 1,000 times closer"), steps(stepsToShrink(eta, axes)), "test"],
              ]} />
          )}
          {part === "batches" && (
            <ResultCard headline={[tr("Écart au minimum, par paquets", "Gap to the minimum, in batches"), size(noisy.gaps[wholeEpoch])]}
              reading={batchReading(wholeEpoch, batch, noisy.gaps[wholeEpoch], full.gaps[wholeEpoch])}
              figures={[
                [tr("Écart, sur les 400", "Gap, on all 400"), size(full.gaps[wholeEpoch])],
                [tr("Pas par époque", "Steps per epoch"), noisy.perEpoch],
                [tr("Pas maximal, sur les 400", "Maximum step, on all 400"), num(1 / axes.big)],
              ]} />
          )}
        </>
      }>
          <div className="stage-top">
            <p className="hint">
              {flat ? tr("Cliquez ou glissez pour changer le point de départ.", "Click or drag to change the starting point.") : tr("Cliquez ou glissez pour déplacer le départ. L’étoile est la solution.", "Click or drag to move the start. The star is the solution.")}
            </p>
            {!flat && (
              <div className="seg" role="group" aria-label={tr("Quel graphique ?", "Which chart?")}>
                <button type="button" aria-pressed={!curve} onClick={() => setCurve(false)}>{tr("Le chemin", "The path")}</button>
                <button type="button" aria-pressed={curve} onClick={() => setCurve(true)}>{part === "plane" ? tr("La distance", "The distance") : tr("L’écart", "The gap")}</button>
              </div>
            )}
          </div>

          {flat && (
            <>
              <ParabolaPlot path={line} count={frame} onStart={(value) => change({ start1: value })} />
              <div className="legend">
                <span><i style={{ background: MINT }} /><b>{tr("perte (b − 3)²", "loss (b − 3)²")}</b></span>
                <span><i style={{ background: CORAL }} /><b>{tr("pas successifs", "successive steps")}</b></span>
                <span><i style={{ background: AMBER }} /><b>{tr("pente sous le point", "slope under the point")}</b></span>
              </div>
            </>
          )}
          {part === "plane" && !curve && (
            <BowlPlot design={design} axes={axes} onStart={(value) => change({ start2: value })}
              trails={[{ name: tr("descente", "descent"), points: plane.slice(0, frame + 1), color: CORAL, dots: true }]} />
          )}
          {part === "plane" && curve && (
            <LogLines label={tr("Distance à la solution selon le pas", "Distance to the solution by step")} xName={tr("pas", "step")} span={STEPS.bowl} count={frame}
              series={[{ name: tr("distance", "distance"), color: CORAL, values: plane.map((p) => distance(p, design.best)) }]} />
          )}
          {part === "batches" && !curve && (
            <BowlPlot design={design} axes={axes} onStart={(value) => change({ start2: value })}
              trails={[
                { name: tr("complète", "full"), points: full.path.slice(0, wholeEpoch + 1), color: MUTED, width: 3, dots: true },
                { name: tr("paquets", "batches"), points: noisy.path.slice(0, taken + 1), color: CORAL, width: batch === 1 ? 1 : 2 },
              ]} />
          )}
          {part === "batches" && curve && (
            <>
              <LogLines label={tr("Écart au minimum selon l'époque", "Gap to the minimum by epoch")} xName={tr("époque", "epoch")} span={EPOCHS} count={wholeEpoch}
                series={[
                  { name: tr("paquets", "batches"), color: CORAL, values: noisy.gaps },
                  { name: tr("complète", "full"), color: MUTED, values: full.gaps, dashed: true },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>{tr("par paquets", "in batches")}</b></span>
                <span><i className="dashed" style={{ background: MUTED }} /><b>{tr("sur les 400", "on all 400")}</b></span>
              </div>
            </>
          )}

          <PlayBar playing={stepper.running} onToggle={stepper.toggle}
            onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
            onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
            label={part === "batches" ? tr(`époque ${num(epoch, 1)} / ${EPOCHS}`, `epoch ${num(epoch, 1)} / ${EPOCHS}`) : tr(`pas ${frame} / ${LENGTH[part]}`, `step ${frame} / ${LENGTH[part]}`)} />
    </Workbench>
  );
}
