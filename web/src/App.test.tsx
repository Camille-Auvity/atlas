import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import App from "./App";
import { FICHES } from "./lib/catalog";

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

describe("App routing", () => {
  test("home shows the headline and one card per fiche", async () => {
    open("/");
    expect(await screen.findByRole("heading", { level: 1, name: /à manipuler/i })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(FICHES.length);
  });

  test("the gallery search ignores accents", async () => {
    open("/");
    const user = userEvent.setup();
    await user.type(await screen.findByRole("searchbox"), "foret");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Forêt aléatoire"]);
  });

  test("the top bar leads to the three penalty fiches", async () => {
    open("/");
    const nav = screen.getByRole("navigation", { name: /navigation principale/i });
    const user = userEvent.setup();
    await user.click(within(nav).getByRole("link", { name: "LASSO" }));
    expect(await screen.findByRole("heading", { level: 1, name: /lasso/i })).toBeInTheDocument();
    await user.click(within(nav).getByRole("link", { name: "Elastic Net" }));
    expect(await screen.findByRole("heading", { level: 1, name: /elastic net/i })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: /part l1/i })).toBeInTheDocument();
  });

  test("every card that can be opened points to an existing route", async () => {
    for (const to of new Set(FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to])))) {
      const view = open(to);
      expect(await screen.findByRole("heading", { level: 1 })).not.toHaveTextContent(/à manipuler/i);
      view.unmount();
    }
  });

  test("an unknown path redirects home", async () => {
    open("/inexistant");
    expect(await screen.findByRole("heading", { level: 1, name: /à manipuler/i })).toBeInTheDocument();
  });
});
