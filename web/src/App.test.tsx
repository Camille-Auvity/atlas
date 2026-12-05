import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import App from "./App";
import { FICHES, territoryPath, THEMES } from "./lib/catalog";
import { PAGE_PATHS } from "./lib/paths";

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const menu = () => screen.getByRole("navigation", { name: /navigation principale/i });
const entry = (name: string | RegExp) => within(menu()).getByRole("link", { name });
const title = (name: RegExp) => screen.findByRole("heading", { level: 1, name });

describe("App routing", () => {
  test("the landing page has two models to play with and leads to all the fiches", async () => {
    open("/");
    await title(/à manipuler/i);
    expect(screen.getByRole("img", { name: /classifieur logistique/i })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /régression polynomiale/i })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("link", { name: `Voir les ${FICHES.length} fiches` }));
    expect(await title(/toutes les fiches/i)).toBeInTheDocument();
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
  }, 30000);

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

describe("side menu", () => {
  test("every fiche is listed from the start, and no theme folds", async () => {
    open("/");
    await title(/à manipuler/i);
    const listed = within(menu()).getAllByRole("link").map((a) => a.getAttribute("href"));
    for (const f of FICHES) if (f.status !== "bientot") expect(listed, f.name).toContain(f.to);
    expect(within(menu()).queryAllByRole("button", { expanded: false })).toHaveLength(0);
    for (const theme of THEMES) expect(entry(theme)).toHaveAttribute("href", territoryPath(theme));
  });

  test("a theme title leads to its territory, and is marked there", async () => {
    open("/");
    await userEvent.setup().click(entry("Arbres"));
    expect(await title(/^Arbres$/)).toBeInTheDocument();
    expect(entry("Arbres")).toHaveAttribute("aria-current", "page");
  });

  test("the open fiche is marked, with its theme, and its neighbours stay one click apart", async () => {
    open("/lasso");
    await title(/lasso/i);
    expect(entry(/lasso/i)).toHaveAttribute("aria-current", "page");
    expect(entry("Pénalisation")).toHaveAttribute("data-current");
    expect(entry("Arbres")).not.toHaveAttribute("data-current");
    await userEvent.setup().click(entry(/elastic net/i));
    expect(await title(/elastic net/i)).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: /part pour l1/i })).toBeInTheDocument();
  });

  test("from the keyboard, the first link jumps over the menu to the page", async () => {
    open("/lasso");
    await title(/lasso/i);
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole("link", { name: "Aller au contenu" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("main")).toHaveFocus();
  });

  test("on a phone, the menu opens on the page being read", async () => {
    open("/k-means");
    await title(/k-means/i);
    await userEvent.setup().click(screen.getByRole("button", { name: "Menu" }));
    expect(entry("k-means")).toHaveFocus();
  });

  test("on a phone, the menu button opens the list; choosing a page or Escape closes it", async () => {
    open("/");
    await title(/à manipuler/i);
    const user = userEvent.setup();
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");

    await user.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveFocus();

    await user.click(button);
    await user.click(within(menu()).getByRole("link", { name: "Toutes les fiches" }));
    expect(await title(/toutes les fiches/i)).toBeInTheDocument();
    expect(button).toHaveAttribute("aria-expanded", "false");

    await user.click(button);
    await user.click(within(menu()).getByRole("link", { name: "Toutes les fiches" }));
    expect(button).toHaveAttribute("aria-expanded", "false");
  });
});
