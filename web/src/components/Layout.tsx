import { useEffect, useRef, useState, type CSSProperties, type JSX, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { THEME_COLORS, THEME_NAMES, territoryPath, type Theme } from "../lib/catalog";
import { chooseLang, LANG, tr, type Lang } from "../lib/i18n";
import { MENU, themeOf } from "../lib/menu";
import { scrollFor } from "../lib/menuScroll";
import { useAppearance, usePalette, type Appearance } from "../lib/theme";
import { useMedia } from "../lib/useMedia";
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
      {tr("Aller au contenu", "Skip to content")}
    </a>
  );
}

/** The name leads home. The mark beside it keeps a secret: see lib/useHiddenMenu. */
function Brand({ onMark }: { onMark: () => void }): JSX.Element {
  return (
    <div className="brand">
      <span className="brand-mark" onClick={onMark}><Logo /></span>
      <Link to="/" className="brand-name" aria-label={tr("Atlas, accueil", "Atlas, home")}>
        <b>ATLAS</b>
        <small>{tr("Le machine learning à manipuler", "Hands-on machine learning")}</small>
      </Link>
    </div>
  );
}

const APPEARANCES: [Appearance, string][] = [["dark", tr("Sombre", "Dark")], ["light", tr("Clair", "Light")]];

function AppearanceSwitch(): JSX.Element {
  const [appearance, choose] = useAppearance();
  return (
    <div className="seg appearance" role="group" aria-label={tr("Apparence", "Appearance")}>
      {APPEARANCES.map(([value, name]) => (
        <button key={value} type="button" aria-pressed={appearance === value} onClick={() => choose(value)}>{name}</button>
      ))}
    </div>
  );
}

/** The two languages, each written in itself. Choosing the other one reloads the page (see lib/i18n). */
const LANGUAGES: [Lang, string][] = [["fr", "Français"], ["en", "English"]];

function LanguageSwitch(): JSX.Element {
  return (
    <div className="seg language" role="group" aria-label={tr("Langue", "Language")}>
      {LANGUAGES.map(([value, name]) => (
        <button key={value} type="button" lang={value} aria-pressed={LANG === value} onClick={() => chooseLang(value)}>{name}</button>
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
            <i aria-hidden="true" />{THEME_NAMES[theme]}
          </NavLink>
          <ul>
            {fiches.map((f) => <li key={f.to}><NavLink to={f.to} className="side-link">{f.name}</NavLink></li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  useScrollToTopOnNavigate();
  const { pathname } = useLocation();
  const current = themeOf(pathname);
  const [palette, choosePalette] = usePalette();
  const secret = useHiddenMenu();
  // Under 961 px the menu is a drawer with every fiche listed; otherwise it is the narrow rail.
  const phone = useMedia("(max-width: 960px)");
  const mode = phone ? "drawer" : "rail";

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
          onClick={() => setOpenedOn(drawer ? null : pathname)}>{tr("Menu", "Menu")}</button>
      </header>
      <nav ref={nav} id="menu" className={drawer ? "sidebar open" : "sidebar"} data-mode={mode} aria-label={tr("Navigation principale", "Main navigation")}
        onClick={(e) => { if ((e.target as Element).closest("a")) setOpenedOn(null); }}>
        <div className="sidebar-head">
          <Brand onMark={secret.knock} />
          <button type="button" className="btn small close" onClick={() => setOpenedOn(null)}>{tr("Fermer", "Close")}</button>
        </div>
        <NavLink to="/" end className="side-link">{tr("Accueil", "Home")}</NavLink>
        <NavLink to="/fiches" className="side-link">{tr("Toutes les fiches", "All entries")}</NavLink>
        {mode === "rail" ? <Rail current={current} /> : <FullList current={current} />}
        <AppearanceSwitch />
        <LanguageSwitch />
      </nav>
      {drawer && <div className="scrim" onClick={() => setOpenedOn(null)} />}
      <main id="contenu" className="main" tabIndex={-1} inert={drawer}>{children}</main>
      {secret.open && <ThemeMenu chosen={palette} choose={choosePalette} close={secret.close} />}
    </div>
  );
}
