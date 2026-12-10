import { useMemo, useState, type JSX } from "react";
import { Breaking } from "../../components/lab/Breaking";
import { BowlPlot, LogLines, ParabolaPlot } from "../../components/lab/descentCharts";
import { PlayBar } from "../../components/lab/PlayBar";
import { useStepper } from "../../components/lab/useStepper";
import { CORAL, MUTED } from "../../components/lab/view";
import type { Broken } from "../../lib/challenge";
import { tr } from "../../lib/i18n";
import {
  bowlRun, CHALLENGES, EPOCHS, gapRun, parabolaRun, QUIET_GAP, STEPS, type Challenge, type Knobs,
} from "../../lib/demos/descentChallenges";
import { BatchChoice, DecayChoice, EtaSlider, OrderChoice, RhoSlider, ScaleChoice } from "./controls";

const END = Number.MAX_SAFE_INTEGER;
const VIEW = {
  parabola: { length: STEPS.parabola, period: 450, unit: tr("pas", "step") },
  bowl: { length: STEPS.bowl, period: 160, unit: tr("pas", "step") },
  gaps: { length: EPOCHS, period: 400, unit: tr("époque", "epoch") },
};

/** The chart of a challenge, replayed step by step. */
function Replay({ challenge, knobs }: { challenge: Challenge; knobs: Knobs }): JSX.Element {
  const { length, period, unit } = VIEW[challenge.view];
  const line = useMemo(() => (challenge.view === "parabola" ? parabolaRun(knobs) : []), [challenge, knobs]);
  const bowl = useMemo(() => (challenge.view === "bowl" ? { now: bowlRun(knobs), before: bowlRun(challenge.broken) } : null), [challenge, knobs]);
  const gaps = useMemo(() => (challenge.view === "gaps" ? { now: gapRun(knobs), before: gapRun(challenge.broken) } : null), [challenge, knobs]);
  const stepper = useStepper(END, length + 1, period);
  const frame = stepper.step - 1;
  // A new setting shows where it leads, without waiting for Play.
  const [seen, setSeen] = useState(knobs);
  if (seen !== knobs) {
    setSeen(knobs);
    stepper.end();
  }

  return (
    <>
      {challenge.view === "parabola" && <ParabolaPlot path={line} count={frame} />}
      {bowl && (
        <BowlPlot design={bowl.now.design} axes={bowl.now.axes}
          trails={[{ name: tr("descente", "descent"), points: bowl.now.path.slice(0, frame + 1), color: CORAL, dots: true }]} />
      )}
      {gaps && (
        <>
          <LogLines label={tr("Écart au minimum selon l'époque", "Gap to the minimum by epoch")} xName={tr("époque", "epoch")} span={EPOCHS} count={frame} goal={QUIET_GAP}
            series={[
              { name: tr("au départ", "at the start"), color: MUTED, values: gaps.before, dashed: true },
              { name: tr("vos réglages", "your settings"), color: CORAL, values: gaps.now },
            ]} />
          <div className="legend">
            <span><i style={{ background: CORAL }} /><b>{tr("avec vos réglages", "with your settings")}</b></span>
            <span><i className="dashed" style={{ background: MUTED }} /><b>{tr("au départ du défi", "at the start of the challenge")}</b></span>
          </div>
        </>
      )}
      <PlayBar playing={stepper.running} onToggle={stepper.toggle}
        onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
        speed={stepper.speed} onSpeed={stepper.setSpeed} label={`${unit} ${frame} / ${length}`} />
    </>
  );
}

export function Break({ state, onState }: { state: Broken<Knobs>; onState: (next: Broken<Knobs>) => void }): JSX.Element {
  return (
    <Breaking challenges={CHALLENGES} state={state} onState={onState}
      stage={(challenge, knobs) => <Replay challenge={challenge} knobs={knobs} />}
      controls={(challenge, knobs, set) => (
        <>
          {challenge.offers.includes("eta") && <EtaSlider value={knobs.eta} onChange={(eta) => set({ eta })} />}
          {challenge.offers.includes("rho") && <RhoSlider value={knobs.rho} onChange={(rho) => set({ rho })} />}
          {challenge.offers.includes("scale") && <ScaleChoice value={knobs.scale} onChange={(scale) => set({ scale })} />}
          {challenge.offers.includes("decay") && <DecayChoice value={knobs.decay} onChange={(decay) => set({ decay })} />}
          {challenge.offers.includes("sorted") && <OrderChoice value={knobs.sorted} onChange={(sorted) => set({ sorted })} />}
          {challenge.offers.includes("batch") && <BatchChoice value={knobs.batch} onChange={(batch) => set({ batch })} />}
        </>
      )} />
  );
}
