import { useMemo, type JSX, type ReactNode } from "react";
import type { Broken, Challenge } from "../../lib/challenge";
import { tr } from "../../lib/i18n";
import { ResultCard } from "./ResultCard";

/** The broken models, one challenge at a time: see what fails, then repair it. */
export function Breaking<K, C extends Challenge<K>>({ challenges, state, onState, stage, controls }: {
  challenges: readonly C[];
  state: Broken<K>;
  onState: (next: Broken<K>) => void;
  /** What is drawn; `set` lets the chart itself change a setting, by a click or a drag. */
  stage: (challenge: C, knobs: K, set: (change: Partial<K>) => void) => ReactNode;
  controls: (challenge: C, knobs: K, set: (change: Partial<K>) => void) => ReactNode;
}): JSX.Element {
  const challenge = challenges.find((c) => c.id === state.open)!;
  const knobs = state.knobs[challenge.id];
  const verdicts = useMemo(() => new Map(challenges.map((c) => [c.id, c.judge(state.knobs[c.id])])), [challenges, state.knobs]);
  const verdict = verdicts.get(challenge.id)!;
  const told = useMemo(() => challenge.story(), [challenge]);
  const put = (next: K) => onState({ ...state, knobs: { ...state.knobs, [challenge.id]: next } });
  const set = (change: Partial<K>) => put({ ...knobs, ...change });

  return (
    <>
      <div className="challenges" role="group" aria-label={tr("Défis", "Challenges")}>
        {challenges.map((c) => (
          <button key={c.id} type="button" aria-pressed={c.id === challenge.id} onClick={() => onState({ ...state, open: c.id })}>
            {c.name}
            {verdicts.get(c.id)!.repaired && <><span className="done" aria-hidden="true">✓</span><span className="sr-only"> {tr("(réparé)", "(fixed)")}</span></>}
          </button>
        ))}
      </div>

      <div className="lab challenge">
        <section className="stage panel" aria-label={tr("Graphique", "Chart")}>
          {/* What fails is told above the chart; the goal, the settings and the verdict stay together beside it. */}
          <p className="verdict told" role="status">{told}</p>
          <div key={challenge.id}>{stage(challenge, knobs, set)}</div>
        </section>

        <aside className="controls side-stack" aria-label={tr("Réglages", "Settings")}>
          <div className="panel">
            <h2 className="panel-title">{challenge.name}</h2>
            <p className="goal">{tr("À vous :", "Your turn:")} {challenge.goal}</p>
            {controls(challenge, knobs, set)}
            <button type="button" className="btn small retry" onClick={() => put(challenge.broken)}>{tr("Recommencer ce défi", "Restart this challenge")}</button>
          </div>
          <ResultCard wide headline={verdict.measure} reading={verdict.status} figures={verdict.figures} />
        </aside>
      </div>
    </>
  );
}
