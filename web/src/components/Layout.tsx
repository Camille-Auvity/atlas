import { useEffect, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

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

const LINKS = [
  { to: "/", label: "Toutes les fiches" },
  { to: "/ridge", label: "Ridge" },
  { to: "/lasso", label: "LASSO" },
  { to: "/elastic-net", label: "Elastic Net" },
];

export function Layout({ children }: { children: ReactNode }) {
  useScrollToTopOnNavigate();

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M3 15c5 0 6-8 11-8 3 0 5 2 7 4" /></svg>
          Atlas
        </Link>
        <nav aria-label="Navigation principale">
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end>{link.label}</NavLink>
          ))}
        </nav>
      </header>
      <main className="main">{children}</main>
    </>
  );
}
