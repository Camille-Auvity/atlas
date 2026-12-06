import { useEffect, useRef, type JSX, type KeyboardEvent } from "react";
import { tr } from "../lib/i18n";
import { PALETTES, type Palette } from "../lib/theme";

/** The menu behind the easter egg (see lib/useHiddenMenu): it closes on a pick, Escape or a click elsewhere. */
export function ThemeMenu({ chosen, choose, close }: { chosen: Palette; choose: (next: Palette) => void; close: () => void }): JSX.Element {
  const menu = useRef<HTMLDivElement>(null);
  const before = useRef<Element | null>(null);

  useEffect(() => {
    before.current = document.activeElement;
    menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    const onDown = (e: MouseEvent) => {
      const target = e.target as Element;
      if (!menu.current?.contains(target) && !target.closest(".brand-mark")) close();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [close]);

  /** Leaving by the keyboard or by a pick puts the focus back where it was. */
  const leave = () => {
    close();
    if (before.current instanceof HTMLElement) before.current.focus();
  };

  const onKey = (e: KeyboardEvent) => {
    const items = [...menu.current!.querySelectorAll("button")];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") {
      e.stopPropagation(); // the drawer behind, if open, stays open
      leave();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      items[(at + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus();
    } else if (e.key === "Tab") close();
  };

  return (
    <div ref={menu} className="theme-menu" role="menu" aria-label={tr("Thème", "Theme")} onKeyDown={onKey}>
      {PALETTES.map((p) => (
        <button key={p.value} type="button" role="menuitemradio" aria-checked={p.value === chosen}
          onClick={() => { choose(p.value); leave(); }}>
          <span className="theme-swatch" aria-hidden="true">{p.swatch.map((c) => <i key={c} style={{ background: c }} />)}</span>
          {p.name}
        </button>
      ))}
    </div>
  );
}
