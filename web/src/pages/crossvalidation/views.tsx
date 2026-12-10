import type { JSX, SVGProps } from "react";
import { ErrorBars } from "../../components/lab/ErrorBars";
import { PlayBar } from "../../components/lab/PlayBar";
import { Diamond, Plot } from "../../components/lab/Plot";
import { SemiLog } from "../../components/lab/SemiLog";
import { useStepper } from "../../components/lab/useStepper";
import { AMBER, BG, CORAL, cx, cy, MINT, MUTED, SKY, curve } from "../../components/lab/view";
import {
  DEGREES, everyMixing, foldCurve, foldRun, MIXINGS, type FoldChallenge, type FoldChoice, type FoldKnobs, type score,
} from "../../lib/challenges/foundations";
import { truth, type Point } from "../../lib/demos/penalized";
import { tr } from "../../lib/i18n";

export type Fold = ReturnType<typeof score>["folds"][number];
type Curve = ReturnType<typeof foldCurve>;

/** One round: the block in examination, the model learned on the others, and the role of every point. */
export function Folding({ points, fold, mode, degree, handlers, timeline }: {
  points: Point[]; fold: Fold; mode: FoldChoice; degree: number; handlers?: SVGProps<SVGSVGElement>; timeline: boolean;
}): JSX.Element {
  const roles = points.map((p, i) => ({ p, i, role: fold.valid.includes(i) ? "valid" : fold.train.includes(i) ? "train" : "unused" }));
  const ordered = [...roles].sort((a, b) => a.p.x - b.p.x);
  const grab = handlers ? "grab" : undefined;
  return (
    <>
      <Plot label={tr("Bloc de validation et modèle appris sur les autres blocs", "Validation fold and model learned on the other folds")} handlers={handlers} xName={mode === "shuffled" ? undefined : tr("temps", "time")}>
        <polyline points={curve(truth)} fill="none" stroke={MINT} strokeWidth={2} strokeDasharray="6 6" opacity={0.8} />
        {fold.model && roles.filter((r) => r.role === "valid").map(({ p, i }) => (
          <line key={i} x1={cx(p.x)} x2={cx(p.x)} y1={cy(p.y)} y2={Math.max(-999, Math.min(999, cy(fold.model!(p.x))))} stroke={AMBER} strokeWidth={1.5} />
        ))}
        {fold.model && <polyline points={curve(fold.model)} fill="none" stroke={CORAL} strokeWidth={3.5} strokeLinejoin="round" />}
        {roles.map(({ p, i, role }) =>
          role === "valid" ? <g key={i} cursor={grab}><Diamond p={p} color={AMBER} stroke={BG} /></g>
            : <circle key={i} cx={cx(p.x)} cy={cy(p.y)} r={7} fill={role === "train" ? SKY : BG} stroke={role === "train" ? BG : MUTED} strokeWidth={2} cursor={grab} />,
        )}
      </Plot>
      <div className="legend">
        <span><i style={{ background: SKY }} /><b>{tr("apprend (ronds pleins)", "learns (filled circles)")}</b></span>
        <span><i style={{ background: AMBER }} /><b>{tr("validation (losanges)", "validation (diamonds)")}</b></span>
        {mode === "expanding" && <span><i style={{ background: MUTED }} /><b>{tr("pas encore utilisé (ronds vides)", "not yet used (empty circles)")}</b></span>}
        <span><i style={{ background: CORAL }} /><b>{tr("modèle de ce tour", "model of this round")}</b></span>
      </div>
      {!fold.model && <p className="verdict">{tr(`Pas assez de points d'entraînement (${fold.train.length}) pour un degré ${degree} : ce bloc ne compte pas.`, `Not enough training points (${fold.train.length}) for degree ${degree}: this fold does not count.`)}</p>}
      {timeline && (
        <>
          <h3>{tr("Le rôle de chaque observation, rangées selon x", "The role of each observation, ordered by x")}</h3>
          <div className="timeline" role="img" aria-label={tr(`${fold.valid.length} observations en validation, ${fold.train.length} en apprentissage`, `${fold.valid.length} observations in validation, ${fold.train.length} in training`)}>
            {ordered.map(({ i, role }) => <i key={i} className={role} />)}
          </div>
        </>
      )}
    </>
  );
}

/** A challenge on the time series: the rounds, one by one. */
function Replay({ knobs }: { knobs: FoldKnobs }): JSX.Element {
  const run = foldRun(knobs);
  const count = run.folds.length;
  const stepper = useStepper(1, count, 1100);
  const seen = run.folds.slice(0, stepper.step).flatMap((f) => (f.error === null ? [] : [f.error]));
  return (
    <>
      <Folding points={run.points} fold={run.folds[stepper.step - 1]} mode={knobs.mode} degree={knobs.degree} timeline />
      <PlayBar playing={stepper.running} onToggle={stepper.toggle} onBack={() => stepper.go(stepper.step - 1)} onForward={() => stepper.go(stepper.step + 1)}
        speed={stepper.speed} onSpeed={stepper.setSpeed} label={tr(`tour ${stepper.step} / ${count}`, `round ${stepper.step} / ${count}`)} />
      <ErrorBars slots={count} current={stepper.step - 1} mean={seen.length ? seen.reduce((s, v) => s + v, 0) / seen.length : Number.NaN}
        label={tr("Erreur de validation de chaque bloc", "Validation error of each fold")} values={run.folds.map((f, i) => (i < stepper.step ? f.error : null))} onSelect={(i) => stepper.go(i + 1)} />
    </>
  );
}

/** The score of every degree, with its standard error and the training error, on a log scale. */
export function DegreeScores({ byDegree, degree, marks, onSelect, hint }: {
  byDegree: Curve; degree: number; marks?: { degree: number; text: string }[]; onSelect?: (d: number) => void; hint?: string;
}): JSX.Element {
  return (
    <>
      {hint && <p className="hint">{hint}</p>}
      <SemiLog degrees={DEGREES} selected={degree} label={tr("Erreur de validation croisée selon le degré", "Cross-validation error by degree")} onSelect={onSelect} marks={marks}
        series={[
          { name: tr("validation croisée", "cross-validation"), color: CORAL, values: byDegree.map((r) => r.mean), whiskers: byDegree.map((r) => r.se) },
          { name: tr("entraînement", "training"), color: MINT, values: byDegree.map((r) => r.training) },
        ]} />
      <div className="legend">
        <span><i style={{ background: CORAL }} /><b>{tr("erreur de validation croisée", "cross-validation error")}</b></span>
        <span><i className="dashed" style={{ background: MINT }} /><b>{tr("erreur d'entraînement", "training error")}</b></span>
      </div>
    </>
  );
}

/** The chart of a challenge: the curve of scores, the scores of many mixings, or the rounds themselves. */
export function Challenged({ challenge, knobs }: { challenge: FoldChallenge; knobs: FoldKnobs }): JSX.Element {
  if (challenge.view === "degrees") {
    return <DegreeScores byDegree={foldCurve()} degree={knobs.degree} hint={tr("Les barres verticales valent ± une erreur type.", "The vertical bars are ± one standard error.")} />;
  }
  if (challenge.view === "mixings") {
    const means = everyMixing(knobs.k, knobs.degree);
    return (
      <>
        <p className="hint">{tr(`Une barre par mélange : le score obtenu avec ${knobs.k} blocs.`, `One bar per shuffle: the score obtained with ${knobs.k} folds.`)}</p>
        <ErrorBars slots={MIXINGS} values={means} current={-1} mean={means.reduce((s, v) => s + v, 0) / MIXINGS} label={tr("Score de chaque mélange des blocs", "Score of each shuffle of the folds")} />
      </>
    );
  }
  return <Replay key={`${knobs.mode}-${knobs.k}-${knobs.degree}`} knobs={knobs} />;
}
