import type { CSSProperties, JSX, ReactNode } from "react";

/** One term of a live formula: the expression, its plain name and its current value. */
export function Term({ expr, name, value, color }: { expr: ReactNode; name: string; value: string; color: string }): JSX.Element {
  return (
    <span className="term" style={{ "--c": color } as CSSProperties}>
      <span className="expr">{expr}</span>
      <small>{name}</small>
      <b>{value}</b>
    </span>
  );
}
