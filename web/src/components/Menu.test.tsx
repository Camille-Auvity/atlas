import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "../App";
import { FICHES, territoryPath, THEMES } from "../lib/catalog";

const open = (path = "/") => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const menu = () => screen.getByRole("navigation", { name: /navigation principale/i });
const title = (name: RegExp) => screen.findByRole("heading", { level: 1, name });
const hrefs = (root: HTMLElement) => within(root).queryAllByRole("link").map((a) => a.getAttribute("href"));
const opened = FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f]));

/** A screen narrower than the width where the menu becomes a drawer. */
function phone() {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width: 960px"), media: query, addEventListener: () => {}, removeEventListener: () => {},
  }));
}

beforeEach(() => { window.scrollTo = () => {}; });
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

describe("the menu on a computer", () => {
  test("it is always unrolled: every fiche is listed under its territory, with nothing to open", async () => {
    open("/");
    await title(/à manipuler/i);
    const listed = hrefs(menu());
    for (const f of opened) expect(listed, f.name).toContain(f.to);
    for (const theme of THEMES) expect(within(menu()).getByRole("link", { name: theme })).toHaveAttribute("href", territoryPath(theme));
    expect(listed).toContain("/fiches");
    expect(within(menu()).queryAllByRole("button", { expanded: false })).toHaveLength(0);
  });

  test("each territory lists its own fiches, in order", async () => {
    open("/");
    await title(/à manipuler/i);
    const group = within(menu()).getByRole("link", { name: "Arbres" }).parentElement!;
    expect(hrefs(group)).toEqual([territoryPath("Arbres"), ...opened.filter((f) => f.theme === "Arbres").map((f) => f.to)]);
    expect(hrefs(group)).not.toContain("/lasso");
  });

  test("there is no pin, and an old choice kept from before is ignored", async () => {
    localStorage.setItem("atlas-menu", "pinned");
    open("/");
    await title(/à manipuler/i);
    expect(screen.queryByRole("button", { name: /épingler/i })).toBeNull();
    expect(within(menu()).getAllByRole("link", { name: "LASSO (L1)" })).toHaveLength(1);
  });

  test("the open fiche and its territory are marked, and a territory title leads to its map", async () => {
    open("/lasso");
    await title(/lasso/i);
    expect(within(menu()).getByRole("link", { name: /^LASSO/ })).toHaveAttribute("aria-current", "page");
    expect(within(menu()).getByRole("link", { name: "Pénalisation" })).toHaveAttribute("data-current");
    expect(within(menu()).getByRole("link", { name: "Arbres" })).not.toHaveAttribute("data-current");
    await userEvent.setup().click(within(menu()).getByRole("link", { name: "Arbres" }));
    expect(await title(/^Arbres$/)).toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: "Arbres" })).toHaveAttribute("aria-current", "page");
  });

  test("the home page marks no territory", async () => {
    open("/");
    await title(/à manipuler/i);
    for (const theme of THEMES) expect(within(menu()).getByRole("link", { name: theme })).not.toHaveAttribute("data-current");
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
});

describe("the drawer of a phone", () => {
  beforeEach(phone);

  test("the whole list is there under each territory, the same as on a computer", async () => {
    open("/");
    await title(/à manipuler/i);
    for (const f of opened) expect(hrefs(menu()), f.name).toContain(f.to);
    for (const theme of THEMES) expect(within(menu()).getByRole("link", { name: theme })).toHaveAttribute("href", territoryPath(theme));
    expect(within(menu()).queryAllByRole("button", { expanded: false })).toHaveLength(0);
    expect(within(menu()).queryByRole("button", { name: /épingler/i })).toBeNull();
  });

  test("the open fiche and its theme are marked, and a theme title leads to its territory", async () => {
    open("/lasso");
    await title(/lasso/i);
    expect(within(menu()).getByRole("link", { name: /lasso/i })).toHaveAttribute("aria-current", "page");
    expect(within(menu()).getByRole("link", { name: "Pénalisation" })).toHaveAttribute("data-current");
    await userEvent.setup().click(within(menu()).getByRole("link", { name: "Arbres" }));
    expect(await title(/^Arbres$/)).toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: "Arbres" })).toHaveAttribute("aria-current", "page");
  });

  test("it opens on the page being read", async () => {
    open("/k-means");
    await title(/k-means/i);
    await userEvent.setup().click(screen.getByRole("button", { name: "Menu" }));
    expect(within(menu()).getByRole("link", { name: "k-means" })).toHaveFocus();
  });

  test("the button opens the list; choosing a page or Escape closes it", async () => {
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
  });
});
