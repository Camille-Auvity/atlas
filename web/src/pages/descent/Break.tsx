import { useMemo, type JSX } from "react";
import { BowlPlot, LogLines, ParabolaPlot } from "../../components/lab/descentCharts";
import { PlayBar } from "../../components/lab/PlayBar";
import { ResultCard } from "../../components/lab/ResultCard";
import { useStepper } from "../../components/lab/useStepper";
import { CORAL, MUTED } from "../../components/lab/view";
import {
  bowlRun, CHALLENGES, EPOCHS, gapRun, judge, parabolaRun, QUIET_GAP, STEPS, story, type ChallengeId, type Knobs,
} from "../../lib/demos/descentChallenges";
import { BatchChoice, DecayChoice, EtaSlider, OrderChoice, RhoSlider, ScaleChoice } from "./controls";
import type { Broken } from "./settings";

const END = Number.MAX_SAFE_INTEGER;
const VIEW = {
  parabola: { length: STEPS.parabola, period: 450, unit: "pas" },
  bowl: { length: STEPS.bowl, period: 160, unit: "pas" },
  gaps: { length: EPOCHS, period: 400, unit: "époque" },
};

/** The broken models, one challenge at a time: see what fails, then repair it. */
export function Break({ state, onState }: { state: Broken; onState: (next: Broken) => void }): JSX.Element {
  const challenge = CHALLENGES.find((c) => c.id === state.open)!;
  const knobs = state.knobs[challenge.id];
  const verdicts = useMemo(() => new Map(CHALLENGES.map((c) => [c.id, judge(c.id, state.knobs[c.id])])), [state.knobs]);
  const verdict = verdicts.get(challenge.id)!;
  const told = useMemo(() => story(challenge.id), [challenge.id]);
  const { length, period, unit } = VIEW[challenge.view];

  const line = useMemo(() => (challenge.view === "parabola" ? parabolaRun(knobs) : []), [challenge, knobs]);
  const bowl = useMemo(() => (challenge.view === "bowl" ? { now: bowlRun(knobs), before: bowlRun(challenge.broken) } : null), [challenge, knobs]);
  const gaps = useMemo(() => (challenge.view === "gaps" ? { now: gapRun(knobs), before: gapRun(challenge.broken) } : null), [challenge, knobs]);

  const stepper = useStepper(END, length + 1, period);
  const frame = stepper.step - 1;

  const set = (change: Partial<Knobs>) => {
    onState({ ...state, knobs: { ...state.knobs, [challenge.id]: { ...knobs, ...change } } });
    stepper.end();
  };
  const open = (id: ChallengeId) => {
    onState({ ...state, open: id });
    stepper.end();
  };

  return (
    <>
      <div className="challenges" role="group" aria-label="Défis">
        {CHALLENGES.map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === challenge.id} onClick={() => open(c.id)}>
            {c.name}
            {verdicts.get(c.id)!.repaired && <><span className="done" aria-hidden="true">✓</span><span className="sr-only"> (réparé)</span></>}
          </button>
        ))}
      </div>

      <div className="lab challenge">
        <section className="stage panel" aria-label="Graphique">
          {/* What fails is told above the chart; the goal, the settings and the verdict stay together beside it. */}
          <p className="verdict told" role="status">{told}</p>
          {challenge.view === "parabola" && <ParabolaPlot path={line} count={frame} />}
          {bowl && (
            <BowlPlot design={bowl.now.design} axes={bowl.now.axes}
              trails={[{ name: "descente", points: bowl.now.path.slice(0, frame + 1), color: CORAL, dots: true }]} />
          )}
          {gaps && (
            <>
              <LogLines label="Écart au minimum selon l'époque" xName="époque" span={EPOCHS} count={frame} goal={QUIET_GAP}
                series={[
                  { name: "au départ", color: MUTED, values: gaps.before, dashed: true },
                  { name: "vos réglages", color: CORAL, values: gaps.now },
                ]} />
              <div className="legend">
                <span><i style={{ background: CORAL }} /><b>avec vos réglages</b></span>
                <span><i style={{ background: MUTED }} /><b>au départ du défi</b></span>
              </div>
            </>
          )}
          <PlayBar playing={stepper.running} onToggle={stepper.toggle}
            onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
            speed={stepper.speed} onSpeed={stepper.setSpeed} label={`${unit} ${frame} / ${length}`} />
        </section>

        <aside className="controls side-stack" aria-label="Réglages">
          <div className="panel">
            <h2 className="panel-title">{challenge.name}</h2>
            <p className="goal">À vous : {challenge.goal}</p>
            {challenge.offers.includes("eta") && <EtaSlider value={knobs.eta} onChange={(eta) => set({ eta })} />}
            {challenge.offers.includes("rho") && <RhoSlider value={knobs.rho} onChange={(rho) => set({ rho })} />}
            {challenge.offers.includes("scale") && <ScaleChoice value={knobs.scale} onChange={(scale) => set({ scale })} />}
            {challenge.offers.includes("decay") && <DecayChoice value={knobs.decay} onChange={(decay) => set({ decay })} />}
            {challenge.offers.includes("sorted") && <OrderChoice value={knobs.sorted} onChange={(sorted) => set({ sorted })} />}
            {challenge.offers.includes("batch") && <BatchChoice value={knobs.batch} onChange={(batch) => set({ batch })} />}
            <button type="button" className="btn small retry" onClick={() => set(challenge.broken)}>Recommencer ce défi</button>
          </div>
          <ResultCard wide headline={verdict.measure} reading={verdict.status} figures={verdict.figures} />
        </aside>
      </div>
    </>
  );
}
