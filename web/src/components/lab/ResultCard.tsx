import type { JSX, ReactNode } from "react";
import { tr } from "../../lib/i18n";

/** A label, its value, and the series it belongs to on the charts. */
export type Figure = [label: ReactNode, value: ReactNode, tone?: "train" | "test"];

const entry = ([label, value, tone]: Figure, key: number) => (
  <div key={key}><dt>{label}</dt><dd className={tone}>{value}</dd></div>
);

/** What the settings produce: one figure in large, a sentence drawn from the computation, and the figures beside it. */
export function ResultCard({ headline, reading, figures, wide = false }: {
  headline: [label: ReactNode, value: ReactNode];
  reading: string;
  figures: (Figure | false)[];
  /** Two figures to a row instead of three, for long values or long names. */
  wide?: boolean;
}): JSX.Element {
  return (
    <section className="result" aria-label={tr("Résultat", "Result")}>
      <dl className="headline">{entry(headline, 0)}</dl>
      <p aria-live="polite">{reading}</p>
      <dl className={wide ? "wide" : undefined}>{figures.filter((f) => f !== false).map(entry)}</dl>
    </section>
  );
}
