import { Children, cloneElement, isValidElement, useEffect, useRef, useState, type JSX, type ReactElement, type ReactNode } from "react";
import { tr } from "../../lib/i18n";

/**
 * A lesson: one chart that stays in view, and the steps that act on it as they are read.
 * The chart may be a function of the step being read, for a lesson whose steps draw different things.
 */
export function Lesson({ stage, children }: { stage: ReactNode | ((active: number) => ReactNode); children: ReactNode }): JSX.Element {
  const list = useRef<HTMLOListElement>(null);
  const [active, setActive] = useState(0);
  const steps = Children.toArray(children).filter(isValidElement) as ReactElement<{ active?: boolean }>[];

  // The step being read is the one in the middle of the screen; the step being used is the one the reader touches.
  useEffect(() => {
    const root = list.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const items = [...root.querySelectorAll<HTMLElement>(":scope > .lstep")];
    const watcher = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setActive(items.indexOf(entry.target as HTMLElement));
    }, { rootMargin: "-35% 0px -45% 0px" });
    items.forEach((item) => watcher.observe(item));
    return () => watcher.disconnect();
  }, []);

  const touched = (target: EventTarget) => {
    const items = [...(list.current?.querySelectorAll(":scope > .lstep") ?? [])];
    const at = items.findIndex((item) => item.contains(target as Node));
    if (at >= 0) setActive(at);
  };

  return (
    <div className="lesson">
      <div className="lesson-stage">{typeof stage === "function" ? stage(active) : stage}</div>
      <ol className="lesson-steps" ref={list} onPointerDownCapture={(e) => touched(e.target)} onFocusCapture={(e) => touched(e.target)}>
        {steps.map((step, i) => cloneElement(step, { key: step.key ?? i, active: i === active }))}
      </ol>
    </div>
  );
}

/** One step: a question, something to do, what it shows, and the sentence to keep. */
export function Step({ title, keep, active = false, children }: { title: string; keep?: ReactNode; active?: boolean; children: ReactNode }): JSX.Element {
  return (
    <li className={active ? "lstep on" : "lstep"}>
      <h3>{title}</h3>
      {children}
      {keep && <p className="keep"><b>{tr("Retenez :", "Keep in mind:")}</b> {keep}</p>}
    </li>
  );
}

/** What the reader does in a step. */
export const Do = ({ children }: { children: ReactNode }): JSX.Element => <div className="do panel">{children}</div>;

/** What the step shows, in a sentence made from the figures on the chart. */
export const See = ({ children }: { children: ReactNode }): JSX.Element => <p className="see" role="status">{children}</p>;
