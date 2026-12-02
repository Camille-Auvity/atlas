import { useEffect, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { NAV_SECTIONS } from "../lib/nav";

/**
 * `BrowserRouter` (react-router 6) never restores or resets scroll position
 * on navigation by itself. Without this, a visitor scrolled down one fiche
 * who clicks another sidebar link lands mid-page on the new one, past its
 * `<h1>` and course section — so every route change scrolls back to the top.
 */
function useScrollToTopOnNavigate(): void {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
}

export function Layout({ children }: { children: ReactNode }) {
  useScrollToTopOnNavigate();

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Navigation principale">
        <NavLink to="/" end className="brand">Atlas</NavLink>
        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="nav-section">
            <div className="nav-section-title">{section.title}</div>
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                data-status={item.status}
                className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <main className="main">{children}</main>
    </div>
  );
}
