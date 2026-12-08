import { useState, type JSX, type ReactNode } from "react";
import { tr } from "../../lib/i18n";

/** A question with one right answer: the reader chooses, and is told why at once. */
export function Quiz({ question, options, right, why, onAnswer }: {
  question: ReactNode;
  options: string[];
  right: number;
  /** Told after the answer; may depend on what was chosen. */
  why: ReactNode | ((picked: number) => ReactNode);
  onAnswer?: (picked: number) => void;
}): JSX.Element {
  const [picked, setPicked] = useState<number | null>(null);
  const answer = (i: number) => { if (picked === null) { setPicked(i); onAnswer?.(i); } };
  return (
    <div className="quiz">
      <p className="quiz-question">{question}</p>
      <div className="quiz-options" role="group" aria-label={tr("Réponses possibles", "Possible answers")}>
        {options.map((option, i) => (
          <button key={option} type="button" disabled={picked !== null} onClick={() => answer(i)}
            className={picked === null ? "" : i === right ? "right" : i === picked ? "wrong" : ""}>
            {option}
          </button>
        ))}
      </div>
      {picked !== null && (
        <p className="see" role="status">
          <b>{picked === right ? tr("Exact. ", "Right. ") : tr("Pas tout à fait. ", "Not quite. ")}</b>
          {typeof why === "function" ? why(picked) : why}
        </p>
      )}
    </div>
  );
}

/** The questions that close a lesson. */
export function SelfCheck({ items }: { items: { question: ReactNode; options: string[]; right: number; why: ReactNode }[] }): JSX.Element {
  return (
    <section className="selfcheck">
      <h2>{tr("Vérifiez-vous", "Check yourself")}</h2>
      <div className="selfcheck-grid">
        {items.map((item, i) => <div className="panel" key={i}><Quiz {...item} /></div>)}
      </div>
    </section>
  );
}
