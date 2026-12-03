import { useEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { FICHES, THEME_COLORS, THEMES, type Theme } from "../lib/catalog";
import { useAppearance, usePalette, type Appearance } from "../lib/theme";
import { Logo } from "./Logo";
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

const MENU = THEMES.map((theme) => ({
  theme,
  fiches: FICHES.flatMap((f) => (f.theme === theme && f.status !== "bientot" ? [{ name: f.name, to: f.to }] : [])),
}));
const themeOf = (pathname: string): Theme | undefined => MENU.find((m) => m.fiches.some((f) => f.to === pathname))?.theme;

/** Which themes are unfolded: the one of the open page, plus whatever the visitor opened or closed by hand. */
function useUnfolded(pathname: string) {
  const current = themeOf(pathname);
  const [chosen, setChosen] = useState<Partial<Record<Theme, boolean>>>({});
  const [seen, setSeen] = useState(pathname);
  // Arriving on a page unfolds its theme, even one that had been folded earlier.
  if (seen !== pathname) {
    setSeen(pathname);
    if (current && chosen[current] === false) setChosen({ ...chosen, [current]: true });
  }
  const isOpen = (theme: Theme) => chosen[theme] ?? theme === current;
  const toggle = (theme: Theme) => setChosen({ ...chosen, [theme]: !isOpen(theme) });
  return { current, isOpen, toggle };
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

const chevron = <svg className="chevron" viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2l4 4-4 4" /></svg>;

export function Layout({ children }: { children: ReactNode }) {
  useScrollToTopOnNavigate();
  const { pathname } = useLocation();
  const { current, isOpen, toggle } = useUnfolded(pathname);
  const [palette, choosePalette] = usePalette();
  const secret = useHiddenMenu();

  // On a narrow screen the menu is a drawer. It remembers the page it was opened on, so any navigation closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const drawer = openedOn === pathname;
  const button = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!drawer) return;
    const opener = button.current;
    nav.current?.querySelector("a")?.focus();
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
  }, [drawer]);

  return (
    <div className="shell">
      <header className="mobilebar" inert={drawer}>
        <Brand onMark={secret.knock} />
        <button ref={button} type="button" className="btn small" aria-expanded={drawer} aria-controls="menu"
          onClick={() => setOpenedOn(drawer ? null : pathname)}>Menu</button>
      </header>
      <nav ref={nav} id="menu" className={drawer ? "sidebar open" : "sidebar"} aria-label="Navigation principale"
        onClick={(e) => { if ((e.target as Element).closest("a")) setOpenedOn(null); }}>
        <div className="sidebar-head">
          <Brand onMark={secret.knock} />
          <button type="button" className="btn small close" onClick={() => setOpenedOn(null)}>Fermer</button>
        </div>
        <NavLink to="/" end className="side-link">Accueil</NavLink>
        <NavLink to="/fiches" className="side-link">Toutes les fiches</NavLink>
        <div className="themes-menu">
          {MENU.map(({ theme, fiches }, i) => (
            <div key={theme} style={{ "--c": THEME_COLORS[theme] } as CSSProperties}>
              <button type="button" className="side-link theme" aria-expanded={isOpen(theme)} aria-controls={`theme-${i}`}
                data-current={theme === current || undefined} onClick={() => toggle(theme)}>
                <i aria-hidden="true" />{theme}{chevron}
              </button>
              <ul id={`theme-${i}`} hidden={!isOpen(theme)}>
                {fiches.map((f) => <li key={f.to}><NavLink to={f.to} className="side-link">{f.name}</NavLink></li>)}
              </ul>
            </div>
          ))}
        </div>
        <AppearanceSwitch />
      </nav>
      {drawer && <div className="scrim" onClick={() => setOpenedOn(null)} />}
      <main className="main" inert={drawer}>{children}</main>
      {secret.open && <ThemeMenu chosen={palette} choose={choosePalette} close={secret.close} />}
    </div>
  );
}
