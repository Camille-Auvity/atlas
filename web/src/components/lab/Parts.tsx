import type { JSX } from "react";
import { tr } from "../../lib/i18n";

/** The parts of a manipulation, meant to be taken in order, one chart each. */
export function Parts<T extends string>({ parts, value, onChange }: {
  parts: readonly { id: T; name: string }[]; value: T; onChange: (next: T) => void;
}): JSX.Element {
  return (
    <nav className="parts" aria-label={tr("Parties", "Parts")}>
      <ol>
        {parts.map((part, i) => (
          <li key={part.id}>
            <button type="button" aria-current={value === part.id ? "step" : undefined} onClick={() => onChange(part.id)}>
              <span className="num" aria-hidden="true">{i + 1}</span>
              {part.name}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
