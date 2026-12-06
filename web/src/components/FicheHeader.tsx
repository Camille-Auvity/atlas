import type { JSX, ReactNode } from "react";
import { tr } from "../lib/i18n";

/**
 * The factsheet masthead shared by every fiche: title, session tag, and a
 * fiche-complète/cours-léger status chip — in place of a per-world hero.
 */
export function HeaderBand({
  title,
  session,
  status,
  thesis,
}: {
  title: string;
  session: string;
  status: "complete" | "cours-leger";
  thesis?: string;
}): JSX.Element {
  return (
    <header className="header-band">
      <div>
        <h1>{title}</h1>
        {thesis && <p className="thesis">{thesis}</p>}
      </div>
      <div className="meta">
        <span>{session}</span>
        <span className={`status-chip ${status === "complete" ? "complete" : "cours-leger"}`}>
          {status === "complete" ? tr("Fiche complète", "Full entry") : tr("Cours léger", "Light course")}
        </span>
      </div>
    </header>
  );
}

/**
 * Wraps a live-computed value so it re-triggers the signature tick-in/
 * tick-hold animation (index.css) on every change — a value that updates
 * never snaps silently. Keying the span on the value itself forces a real
 * remount, which is what retriggers a CSS animation.
 */
export function TickValue({ children }: { children: ReactNode }): JSX.Element {
  return (
    <span className="tick-value" key={String(children)}>
      {children}
    </span>
  );
}
