import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import App from "./App";
import { FICHES, THEMES } from "./lib/catalog";
import { PAGE_PATHS, REDIRECTS } from "./lib/paths";

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const title = (name: RegExp) => screen.findByRole("heading", { level: 1, name });

describe("App routing", () => {
  test("the landing page has two models to play with", async () => {
    open("/");
    await title(/à manipuler/i);
    expect(screen.getByRole("img", { name: /classifieur logistique/i })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /deux vallées vues de dessus/i })).toBeInTheDocument();
  });

  test("from all the fiches, a territory leads to any of its own in two clicks", async () => {
    open("/fiches");
    await title(/toutes les fiches/i);
    const user = userEvent.setup();
    const map = screen.getByRole("group", { name: /Carte des fiches/ });
    expect(within(map).getAllByRole("link")).toHaveLength(THEMES.length);
    await user.click(within(map).getByRole("link", { name: /^Territoire Pénalisation/ }));
    await title(/^Pénalisation$/);
    await user.click(within(screen.getByRole("group", { name: "Carte du territoire Pénalisation" })).getByRole("link", { name: /^LASSO/ }));
    expect(await title(/lasso/i)).toBeInTheDocument();
  });

  test("the gallery search ignores accents", async () => {
    open("/fiches");
    const user = userEvent.setup();
    await user.type(await screen.findByRole("searchbox"), "foret");
    expect(within(screen.getByRole("main")).getAllByRole("link", { name: /^Forêt aléatoire/ })).toHaveLength(1);
    expect(screen.getByText("1 fiche trouvée")).toBeInTheDocument();
  });

  test("every card that can be opened points to an existing route", async () => {
    for (const to of new Set(FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to])))) {
      const view = open(to);
      expect(await screen.findByRole("heading", { level: 1 })).not.toHaveTextContent(/à manipuler/i);
      view.unmount();
    }
  }, 90000);

  test.each([
    ["/pipeline", /train \/ test/i],
    ["/regression", /régression linéaire/i],
    ["/arbres", /arbre de décision/i],
    ["/gradient-et-neurones", /descente de gradient/i],
    ["/non-supervise", /non supervisé/i],
  ])("the old address %s leads to the page that replaced it", async (path, heading) => {
    expect(REDIRECTS[path]).toBeDefined();
    expect(PAGE_PATHS).toContain(path);
    open(path);
    expect(await title(heading)).toBeInTheDocument();
  });

  test("an unknown path redirects home", async () => {
    open("/inexistant");
    expect(await title(/à manipuler/i)).toBeInTheDocument();
  });

  test.each(["/carte", "/carte/xyz", "/carte/Reseaux"])("%s names no territory and leads to all of them", async (path) => {
    open(path);
    expect(await title(/toutes les fiches/i)).toBeInTheDocument();
  });

  test("every address the build writes a file for has its page", async () => {
    for (const path of PAGE_PATHS) {
      const view = open(path);
      // Under the whole suite, loading a page for the first time can outlast the second findByRole waits by default.
      expect(await screen.findByRole("heading", { level: 1 }, { timeout: 15000 }), path).not.toHaveTextContent(/à manipuler/i);
      view.unmount();
    }
  }, 60000);
});
