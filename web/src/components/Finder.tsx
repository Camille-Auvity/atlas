import { useEffect, useRef, useState, type CSSProperties, type JSX, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { THEME_COLORS } from "../lib/catalog";
import { search, TERRITORIES } from "../lib/menu";

/** The box that finds a fiche or a territory from anywhere: type, choose with the arrows, press Enter. */
export function Finder({ close }: {
  /** `back`: the box is left without choosing anything, so the keyboard goes back to where it was. */
  close: (back: boolean) => void;
}): JSX.Element {
  const [typed, setTyped] = useState("");
  const [chosen, setChosen] = useState(0);
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const hits = typed.trim() ? search(typed) : TERRITORIES;

  useEffect(() => input.current?.focus(), []);

  const onKeyDown = (event: KeyboardEvent) => {
    const last = hits.length - 1;
    if (event.key === "Escape") {
      event.stopPropagation(); // the drawer behind a phone's search is not closed with it
      close(true);
    } else if (event.key === "Tab") {
      event.preventDefault(); // the box is the only place to be
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (hits.length) setChosen((now) => (event.key === "ArrowDown" ? (now >= last ? 0 : now + 1) : now <= 0 ? last : now - 1));
    } else if (event.key === "Enter" && hits[chosen]) {
      event.preventDefault();
      close(false);
      navigate(hits[chosen].to);
    }
  };

  return (
    <div className="finder-scrim" onClick={(event) => { if (event.target === event.currentTarget) close(true); }}>
      <div className="finder" role="dialog" aria-modal="true" aria-label="Rechercher dans Atlas" onKeyDown={onKeyDown}>
        <input
          ref={input} type="text" role="combobox" aria-label="Rechercher une fiche ou un territoire" placeholder="Une fiche, un territoire…"
          aria-expanded="true" aria-controls="finder-list" aria-autocomplete="list" autoComplete="off" spellCheck={false}
          aria-activedescendant={hits[chosen] ? `finder-${chosen}` : undefined}
          value={typed} onChange={(event) => { setTyped(event.target.value); setChosen(0); }}
        />
        {typed.trim() === "" && <p className="finder-title">Les territoires</p>}
        <div id="finder-list" role="listbox" aria-label="Résultats">
          {hits.map((hit, i) => (
            <Link key={hit.to} id={`finder-${i}`} role="option" aria-selected={i === chosen} tabIndex={-1} to={hit.to} className="finder-hit"
              style={{ "--c": THEME_COLORS[hit.theme] } as CSSProperties} onClick={() => close(false)} onMouseMove={() => setChosen(i)}>
              <i aria-hidden="true" />
              <b>{hit.name}</b>
              <span>{hit.hint}</span>
            </Link>
          ))}
        </div>
        {hits.length === 0 && <p className="finder-none" role="status">Aucun résultat pour « {typed.trim()} »</p>}
        <p className="finder-keys" aria-hidden="true"><kbd>↑</kbd> <kbd>↓</kbd> pour choisir · <kbd>Entrée</kbd> pour ouvrir · <kbd>Échap</kbd> pour fermer</p>
      </div>
    </div>
  );
}
