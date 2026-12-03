import { useMemo, useState, type JSX } from "react";
import { BowlPlot, LogLines, ParabolaPlot } from "../../components/lab/descentCharts";
import { Parts } from "../../components/lab/Parts";
import { PlayBar } from "../../components/lab/PlayBar";
import { ResultCard } from "../../components/lab/ResultCard";
import { useStepper } from "../../components/lab/useStepper";
import { AMBER, CORAL, MINT, MUTED } from "../../components/lab/view";
import { descend, distance, eigen, makeDesign, parabola, parabolaPath, regime, stepsToShrink, stochastic, TARGET } from "../../lib/demos/descent";
import { EPOCHS, STEPS } from "../../lib/demos/descentChallenges";
import { fr } from "../../lib/format";
import { batchReading, parabolaReading, planeReading, walkReading } from "../../lib/readings";
import { BatchChoice, DecayChoice, EtaSlider, OrderChoice, RhoSlider, ScaleChoice } from "./controls";
import { GENTLE, PARTS, START, type Part, type Settings } from "./settings";

const END = Number.MAX_SAFE_INTEGER;
const FRAMES = 100;
const PERIOD: Record<Part, number> = { walk: 450, step: 450, plane: 160, batches: 90 };
const LENGTH: Record<Part, number> = { walk: STEPS.parabola, step: STEPS.parabola, plane: STEPS.bowl, batches: FRAMES };
const ASK: Record<Part, string> = {
  walk: "Appuyez sur Lecture, ou avancez pas à pas. Le trait ambre montre la pente : le point part toujours à l’opposé.",
  step: "Un seul réglage : le pas. Cherchez celui qui arrive le plus vite, puis celui qui n’arrive jamais.",
  plane: "Deux coefficients : la perte devient une vallée, vue de dessus. Changez la corrélation et regardez le chemin.",
  batches: "La pente est estimée sur quelques observations. Comparez le chemin corail, par paquets, au gris, sur les 400.",
};

const size = (v: number) => (Number.isFinite(v) && v < 1e6 ? fr(v) : "explose");
const steps = (n: number) => (Number.isFinite(n) ? `${n} pas` : "jamais");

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

  const index = PARTS.findIndex((p) => p.id === part);
  const following = PARTS[index + 1];

  return (
    <>
      <Parts parts={PARTS} value={part} onChange={open} />
      <div className="lab">
        <section className="stage panel" aria-label="Graphique">
          <div className="stage-top">
            <p className="hint">
              {flat ? "Cliquez ou glissez pour changer le point de départ." : "Cliquez ou glissez pour déplacer le départ. L’étoile est la solution."}
            </p>
            {!flat && (
              <div className="seg" role="group" aria-label="Quel graphique ?">
                <button type="button" aria-pressed={!curve} onClick={() => setCurve(false)}>Le chemin</button>
                <button type="button" aria-pressed={curve} onClick={() => setCurve(true)}>{part === "plane" ? "La distance" : "L’écart"}</button>
              </div>
            )}
          </div>

          {flat && (
            <>
              <ParabolaPlot path={line} count={frame} onStart={(value) => change({ start1: value })} />
              <div className="legend">
                <span><i style={{ background: MINT }} /><b>perte (b − 3)²</b></span>
                <span><i style={{ background: CORAL }} /><b>pas successifs</b></span>
                <span><i style={{ background: AMBER }} /><b>pente sous le point</b></span>
              </div>
            </>
          )}
          {part === "plane" && !curve && (
            <BowlPlot design={design} axes={axes} onStart={(value) => change({ start2: value })}
              trails={[{ name: "descente", points: plane.slice(0, frame + 1), color: CORAL, dots: true }]} />
          )}
          {part === "plane" && curve && (
            <LogLines label="Distance à la solution selon le pas" xName="pas" span={STEPS.bowl} count={frame}
              series={[{ name: "distance", color: CORAL, values: plane.map((p) => distance(p, design.best)) }]} />
          )}
          {part === "batches" && !curve && (
            <BowlPlot design={design} axes={axes} onStart={(value) => change({ start2: value })}
              trails={[
                { name: "complète", points: full.path.slice(0, wholeEpoch + 1), color: MUTED, width: 3, dots: true },
                { name: "paquets", points: noisy.path.slice(0, taken + 1), color: CORAL, width: batch === 1 ? 1 : 2 },
              ]} />
          )}
          {part === "batches" && curve && (
            <>
              <LogLines label="Écart au minimum selon l'époque" xName="époque" span={EPOCHS} count={wholeEpoch}
                series={[
                  { name: "paquets", color: CORAL, values: noisy.gaps },
                  { name: "complète", color: MUTED, values: full.gaps, dashed: true },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>par paquets</b></span>
                <span><i style={{ background: MUTED }} /><b>sur les 400</b></span>
              </div>
            </>
          )}

          <PlayBar playing={stepper.running} onToggle={stepper.toggle}
            onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
            onReset={reset} speed={stepper.speed} onSpeed={stepper.setSpeed}
            label={part === "batches" ? `époque ${fr(epoch, 1)} / ${EPOCHS}` : `pas ${frame} / ${LENGTH[part]}`} />
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <h2 className="panel-title">{PARTS[index].name}</h2>
            <p className="ask">{ASK[part]}</p>
            {part === "step" && <EtaSlider value={eta} onChange={setEta} />}
            {part === "plane" && (
              <>
                <EtaSlider value={eta} onChange={setEta} />
                <RhoSlider value={rho} onChange={(v) => change({ rho: v })} />
                <details className="more">
                  <summary>Un autre réglage</summary>
                  <ScaleChoice value={scale} onChange={(v) => change({ scale: v })} />
                </details>
              </>
            )}
            {part === "batches" && (
              <>
                <BatchChoice value={batch} onChange={(v) => change({ batch: v })} />
                <DecayChoice value={decay} onChange={(v) => change({ decay: v })} />
                <details className="more">
                  <summary>Les autres réglages</summary>
                  <div className="control-block"><EtaSlider value={eta} onChange={setEta} /></div>
                  <RhoSlider value={rho} onChange={(v) => change({ rho: v })} />
                  <ScaleChoice value={scale} onChange={(v) => change({ scale: v })} />
                  <OrderChoice value={sorted} onChange={(v) => change({ sorted: v })} />
                </details>
              </>
            )}
          </div>

          {part === "walk" && (
            <ResultCard headline={[`b après ${frame} pas`, fr(b, 3)]} reading={walkReading(frame, b, eta)}
              figures={[
                ["Pente en ce point", fr(2 * (b - TARGET), 2)],
                ["Prochain pas", fr(-eta * 2 * (b - TARGET), 2)],
                ["Perte (b − 3)²", fr(parabola(b)), "train"],
              ]} />
          )}
          {part === "step" && (
            <ResultCard headline={[`b après ${frame} pas`, fr(b, 3)]} reading={parabolaReading(b, factor)}
              figures={[
                ["Perte (b − 3)²", fr(parabola(b)), "train"],
                ["Facteur 1 − 2η", fr(factor)],
                ["Descente", regime(factor)],
              ]} />
          )}
          {part === "plane" && (
            <ResultCard wide headline={["Distance à la solution", size(distance(beta, design.best))]}
              reading={planeReading(eta, 1 / axes.big, distance(beta, design.best), distance(start2, design.best))}
              figures={[
                ["Pas maximal 1/λmax", fr(1 / axes.big)],
                ["Conditionnement κ", fr(axes.big / axes.small, 1)],
                ["Pour être 1 000 fois plus près", steps(stepsToShrink(eta, axes)), "test"],
              ]} />
          )}
          {part === "batches" && (
            <ResultCard headline={["Écart au minimum, par paquets", size(noisy.gaps[wholeEpoch])]}
              reading={batchReading(wholeEpoch, batch, noisy.gaps[wholeEpoch], full.gaps[wholeEpoch])}
              figures={[
                ["Écart, sur les 400", size(full.gaps[wholeEpoch])],
                ["Pas par époque", noisy.perEpoch],
                ["Pas maximal, sur les 400", fr(1 / axes.big)],
              ]} />
          )}

          <button type="button" className="btn next" onClick={following ? () => open(following.id) : onBreak}>
            {following ? `Partie suivante : ${following.name}` : "Passer au moment « Casser »"}
          </button>
        </aside>
      </div>
    </>
  );
}
