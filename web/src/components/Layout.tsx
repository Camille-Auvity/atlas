import { useEffect, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { FICHES } from "../lib/catalog";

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

/** One entry per rebuilt theme; it stays lit on every fiche of that theme. */
const THEME_LINKS = (["Fondations", "Régression", "Pénalisation"] as const).map((theme) => ({
  theme,
  routes: FICHES.flatMap((f) => (f.status === "nouvelle" && f.theme === theme ? [f.to] : [])),
}));

export function Layout({ children }: { children: ReactNode }) {
  useScrollToTopOnNavigate();
  const { pathname } = useLocation();

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M3 15c5 0 6-8 11-8 3 0 5 2 7 4" /></svg>
          Atlas
        </Link>
        <nav aria-label="Navigation principale">
          <NavLink to="/" end>Toutes les fiches</NavLink>
          {THEME_LINKS.map(({ theme, routes }) => (
            <Link key={theme} to={routes[0]} aria-current={routes.includes(pathname) ? "true" : undefined}>{theme}</Link>
          ))}
        </nav>
      </header>
      <main className="main">{children}</main>
    </>
  );
}
