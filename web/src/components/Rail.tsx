import { useEffect, useRef, useState, type CSSProperties, type JSX } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { THEME_COLORS, THEME_NAMES, territoryPath, type Theme } from "../lib/catalog";
import { tr } from "../lib/i18n";
import { scrollFor } from "../lib/menuScroll";
import { MENU } from "../lib/menu";

/**
 * The eight territories as a narrow rail. One of them opens a list of its fiches beside the rail, over
 * the page; the list closes by itself on Escape, on a click on the page, on leaving it and on any new page.
 */
export function Rail({ current }: { current?: Theme }): JSX.Element {
  const { pathname } = useLocation();
  // The list remembers the page it was opened on, so any navigation closes it.
  const [opened, setOpened] = useState<{ theme: Theme; on: string } | null>(null);
  const open = opened?.on === pathname ? opened.theme : null;
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const box = list.current;
    const line = box?.querySelector<HTMLElement>('[aria-current="page"]') ?? box?.querySelector<HTMLElement>("a");
    line?.focus({ preventScroll: true });
    if (box && line) {
      const to = scrollFor({ top: line.offsetTop, height: line.offsetHeight }, { scrollTop: box.scrollTop, height: box.clientHeight }, 0);
      if (to !== null) box.scrollTop = to;
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpened(null);
      root.current?.querySelector<HTMLElement>(`[data-theme-name="${open}"]`)?.focus();
    };
    const onPointer = (event: Event) => { if (!root.current?.contains(event.target as Node)) setOpened(null); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const shown = MENU.find((m) => m.theme === open);
  return (
    <div ref={root} className="rail"
      onBlur={(event) => { if (event.relatedTarget && !root.current?.contains(event.relatedTarget as Node)) setOpened(null); }}>
      <div className="rail-list">
        {MENU.map(({ theme }) => (
          <button key={theme} type="button" className="rail-item" data-theme-name={theme} data-current={theme === current || undefined}
            aria-expanded={theme === open} aria-controls={theme === open ? "rail-panel" : undefined}
            style={{ "--c": THEME_COLORS[theme] } as CSSProperties}
            onClick={() => setOpened(theme === open ? null : { theme, on: pathname })}>
            <i aria-hidden="true" />{THEME_NAMES[theme]}
          </button>
        ))}
      </div>
      {shown && (
        <div ref={list} id="rail-panel" className="rail-panel" role="group" aria-label={tr(`Fiches du territoire ${THEME_NAMES[shown.theme]}`, `Entries of the ${THEME_NAMES[shown.theme]} territory`)}
          style={{ "--c": THEME_COLORS[shown.theme] } as CSSProperties}>
          <header>
            <NavLink to={territoryPath(shown.theme)} className="rail-title"><i aria-hidden="true" />{THEME_NAMES[shown.theme]}</NavLink>
            <span>{tr(`${shown.fiches.length} fiche${shown.fiches.length > 1 ? "s" : ""}`, `${shown.fiches.length} ${shown.fiches.length === 1 ? "entry" : "entries"}`)}</span>
          </header>
          <ul>
            {shown.fiches.map((f) => (
              <li key={f.to}>
                <NavLink to={f.to} className="rail-fiche"><b>{f.name}</b><span>{f.blurb}</span></NavLink>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
