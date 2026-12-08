import type { JSX, SVGProps } from "react";
import { ErrorBars } from "../../components/lab/ErrorBars";
import { Diamond, Plot } from "../../components/lab/Plot";
import { AMBER, BG, CORAL, cx, cy, MINT, SKY, curve } from "../../components/lab/view";
import { everySplit, SPLIT, splitRun, type SplitChallenge, type SplitKnobs } from "../../lib/challenges/foundations";
import { truth, type Point } from "../../lib/demos/penalized";
import { tr } from "../../lib/i18n";

/** The two sets of points, the fitted curve and the errors made on the test points. */
export function Split({ points, mask, f, time, leak = false, handlers }: {
  points: Point[]; mask: boolean[]; f: (x: number) => number; time: boolean; leak?: boolean; handlers?: SVGProps<SVGSVGElement>;
}): JSX.Element {
  const test = points.filter((_, i) => mask[i]);
  const train = points.filter((_, i) => !mask[i]);
  return (
    <>
      <Plot label={tr("Points d'entraînement et de test avec la courbe ajustée", "Training and test points with the fitted curve")} handlers={handlers} xName={time ? tr("temps", "time") : undefined}>
        <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 6" opacity={0.8} />
        {!leak && test.map((p, i) => (
          <line key={i} x1={cx(p.x)} x2={cx(p.x)} y1={cy(p.y)} y2={Math.max(-999, Math.min(999, cy(f(p.x))))} stroke={AMBER} strokeWidth={1.5} />
        ))}
        <polyline points={curve(f)} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />
        {train.map((p, i) => <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={7} fill={SKY} stroke={BG} strokeWidth={2} cursor={handlers ? "pointer" : undefined} />)}
        {test.map((p, i) => (
          <g key={i} cursor={handlers ? "pointer" : undefined} opacity={leak ? 0.3 : 1}><Diamond p={p} color={AMBER} stroke={BG} /></g>
        ))}
      </Plot>
      <div className="legend">
        <span><i style={{ background: SKY }} /><b>{tr("entraînement (ronds)", "training (circles)")}</b></span>
        <span><i style={{ background: AMBER }} /><b>{tr("test (losanges)", "test (diamonds)")}</b></span>
        <span><i style={{ background: CORAL }} /><b>{tr("modèle ajusté", "fitted model")}</b></span>
        <span><i style={{ background: MINT }} /><b>{tr("vraie relation", "true relationship")}</b></span>
      </div>
    </>
  );
}

/** The chart of a challenge: the split it measures, or the test error of every split. */
export function Challenged({ challenge, knobs }: { challenge: SplitChallenge; knobs: SplitKnobs }): JSX.Element {
  if (challenge.view === "errors") {
    const errors = everySplit(knobs.degree, knobs.held);
    return (
      <>
        <p className="hint">{tr(`Une barre par découpage, avec ${knobs.held} points de test.`, `One bar per split, with ${knobs.held} test points.`)}</p>
        <ErrorBars slots={SPLIT.splits} values={errors} current={-1} mean={errors.reduce((s, v) => s + v, 0) / SPLIT.splits} label={tr("Erreur de test de chaque découpage", "Test error of each split")} />
      </>
    );
  }
  const run = splitRun(knobs);
  return <Split points={run.points} mask={run.mask} f={run.f} time={challenge.id === "time"} leak={knobs.leak} />;
}
