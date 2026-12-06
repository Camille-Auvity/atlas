import { useCallback, useEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { THEME_COLORS, territoryPath, type Theme } from "../lib/catalog";
import { MENU, themeOf } from "../lib/menu";
import { scrollFor } from "../lib/menuScroll";
import { useAppearance, usePalette, type Appearance } from "../lib/theme";
import { useMedia } from "../lib/useMedia";
import { useMenuPinned } from "../lib/useMenuPinned";
import { SHORTCUT } from "../lib/shortcut";
import { Finder } from "./Finder";
import { Logo } from "./Logo";
import { Rail } from "./Rail";
import { useHiddenMenu } from "../lib/useHiddenMenu";
import { ThemeMenu } from "./ThemeMenu";

/**
 * `BrowserRouter` (react-router 6) never restores or resets scroll position
 * on navigation by itself. Without this, a visitor scrolled down one page
 * who follows a link lands mid-page on the new one, past its `<h1>`.
 */
function useScrollToTopOnNavigate(): void {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
}

/**
 * Scrolls the menu, and only the menu, until the line of the open page is in sight: on each new page,
 * and when the drawer opens. `scrollIntoView` would move the page behind it too.
 */
function useMenuFollows(pathname: string, drawer: boolean) {
  const menu = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = menu.current;
    const line = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !line) return;
    const box = line.getBoundingClientRect();
    const title = line.closest("ul")?.parentElement?.querySelector<HTMLElement>(".side-link.theme");
    const to = scrollFor(
      { top: box.top - nav.getBoundingClientRect().top + nav.scrollTop, height: box.height },
      { scrollTop: nav.scrollTop, height: nav.clientHeight },
      title?.offsetHeight ?? 0,
    );
    if (to !== null) nav.scrollTop = to;
  }, [pathname, drawer]);
  return menu;
}

/** The first stop of the keyboard: past the menu, which lists every fiche, straight to the page. */
function SkipLink({ inert }: { inert: boolean }): JSX.Element {
  return (
    <a className="skip" href="#contenu" inert={inert}
      onClick={(event) => { event.preventDefault(); document.getElementById("contenu")?.focus(); }}>
      Aller au contenu
    </a>
  );
}

/** The name leads home. The mark beside it keeps a secret: see lib/useHiddenMenu. */
function Brand({ onMark }: { onMark: () => void }): JSX.Element {
  return (
    <div className="brand">
      <span className="brand-mark" onClick={onMark}><Logo /></span>
      <Link to="/" className="brand-name" aria-label="Atlas, accueil">
        <b>ATLAS</b>
        <small>Le machine learning à manipuler</small>
      </Link>
    </div>
  );
}

const APPEARANCES: [Appearance, string][] = [["dark", "Sombre"], ["light", "Clair"]];

function AppearanceSwitch(): JSX.Element {
  const [appearance, choose] = useAppearance();
  return (
    <div className="seg appearance" role="group" aria-label="Apparence">
      {APPEARANCES.map(([value, name]) => (
        <button key={value} type="button" aria-pressed={appearance === value} onClick={() => choose(value)}>{name}</button>
      ))}
    </div>
  );
}

/** Every territory with all its fiches under it, none folded. The title of a territory stays stuck while its fiches go by. */
function FullList({ current }: { current?: Theme }): JSX.Element {
  return (
    <div className="themes-menu">
      {MENU.map(({ theme, fiches }) => (
        <div key={theme} style={{ "--c": THEME_COLORS[theme] } as CSSProperties}>
          <NavLink to={territoryPath(theme)} className="side-link theme" data-current={theme === current || undefined}>
            <i aria-hidden="true" />{theme}
          </NavLink>
          <ul>
            {fiches.map((f) => <li key={f.to}><NavLink to={f.to} className="side-link">{f.name}</NavLink></li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

const Magnifier = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <circle cx="8.5" cy="8.5" r="5.5" /><path d="m13 13 4 4" />
  </svg>
);
const Pin = () => (
  <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 3h6l-1 5 3 3H5l3-3z" /><path d="M10 11v6" />
  </svg>
);

export function Layout({ children }: { children: ReactNode }) {
  useScrollToTopOnNavigate();
  const { pathname } = useLocation();
  const current = themeOf(pathname);
  const [palette, choosePalette] = usePalette();
  const secret = useHiddenMenu();
  const [pinned, pin] = useMenuPinned();
  // Under 961 px the menu is a drawer, whatever was pinned; otherwise a rail, unless it is pinned open.
  const phone = useMedia("(max-width: 960px)");
  const mode = phone ? "drawer" : pinned ? "full" : "rail";

  // The search opens from its buttons and from Ctrl or Cmd + K; closing it gives the keyboard back to where it was.
  const [finding, setFinding] = useState(false);
  const before = useRef<Element | null>(null);
  const find = useCallback((on: boolean, back = true) => {
    if (on) before.current = document.activeElement;
    else if (!back) before.current = null; // a result was chosen: the new page starts at its top
    setFinding(on);
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      find(!finding);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [find, finding]);
  useEffect(() => {
    if (finding) return;
    const back = before.current;
    before.current = null;
    if (back instanceof HTMLElement && back.isConnected) back.focus();
  }, [finding]);

  // On a narrow screen the menu is a drawer. It remembers the page it was opened on, so any navigation closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const drawer = openedOn === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const nav = useMenuFollows(pathname, drawer);

  useEffect(() => {
    if (!drawer) return;
    const opener = button.current;
    // The drawer opens on the page being read; useMenuFollows has already brought it into sight.
    const line = nav.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? nav.current?.querySelector("a");
    line?.focus({ preventScroll: true });
    const close = () => setOpenedOn(null);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") close(); };
    const wide = window.matchMedia?.("(min-width: 961px)");
    wide?.addEventListener("change", close);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      wide?.removeEventListener("change", close);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus(); // runs once the page behind the drawer is usable again
    };
  }, [drawer, nav]);

  return (
    <div className={mode === "rail" ? "shell with-rail" : "shell"}>
      <SkipLink inert={drawer} />
      <header className="mobilebar" inert={drawer}>
        <Brand onMark={secret.knock} />
        <button ref={button} type="button" className="btn small" aria-expanded={drawer} aria-controls="menu"
          onClick={() => setOpenedOn(drawer ? null : pathname)}>Menu</button>
      </header>
      <nav ref={nav} id="menu" className={drawer ? "sidebar open" : "sidebar"} data-mode={mode} aria-label="Navigation principale"
        onClick={(e) => { if ((e.target as Element).closest("a")) setOpenedOn(null); }}>
        <div className="sidebar-head">
          <Brand onMark={secret.knock} />
          <button type="button" className="btn small close" onClick={() => setOpenedOn(null)}>Fermer</button>
        </div>
        <NavLink to="/" end className="side-link">Accueil</NavLink>
        <NavLink to="/fiches" className="side-link">Toutes les fiches</NavLink>
        <button type="button" className="side-link find" aria-keyshortcuts="Control+K Meta+K" title={`Rechercher (${SHORTCUT})`} onClick={() => find(true)}>
          <Magnifier />Rechercher<kbd aria-hidden="true">{SHORTCUT}</kbd>
        </button>
        {mode === "rail" ? <Rail current={current} /> : <FullList current={current} />}
        {mode !== "drawer" && (
          <button type="button" className="side-link pin" aria-pressed={pinned} aria-label="Épingler le menu" title="Garder tout le menu affiché" onClick={() => pin(!pinned)}>
            <Pin />Épingler
          </button>
        )}
        <AppearanceSwitch />
      </nav>
      {drawer && <div className="scrim" onClick={() => setOpenedOn(null)} />}
      <main id="contenu" className="main" tabIndex={-1} inert={drawer}>{children}</main>
      {finding && <Finder close={(back) => find(false, back)} />}
      {secret.open && <ThemeMenu chosen={palette} choose={choosePalette} close={secret.close} />}
    </div>
  );
}
