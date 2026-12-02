import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { NAV_SECTIONS } from "../lib/nav";

export function Layout({ children }: { children: ReactNode }) {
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
