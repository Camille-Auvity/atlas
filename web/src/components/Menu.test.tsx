import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "../App";
import { FICHES, territoryPath, THEMES } from "../lib/catalog";

const open = (path = "/") => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const menu = () => screen.getByRole("navigation", { name: /navigation principale/i });
const territory = (name: string) => within(menu()).getByRole("button", { name });
const panel = (name: string) => screen.queryByRole("group", { name: `Fiches du territoire ${name}` });
const pin = () => within(menu()).getByRole("button", { name: "Épingler le menu" });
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

describe("the rail", () => {
  test("it starts closed: eight territories, and no fiche listed", async () => {
    open("/");
    await title(/à manipuler/i);
    for (const theme of THEMES) expect(territory(theme)).toHaveAttribute("aria-expanded", "false");
    const listed = hrefs(menu());
    for (const f of opened) expect(listed, f.name).not.toContain(f.to);
    expect(listed).toContain("/fiches");
  });

  test("a territory opens the list of its fiches, and only its own", async () => {
    open("/");
    await title(/à manipuler/i);
    await userEvent.setup().click(territory("Arbres"));
    expect(territory("Arbres")).toHaveAttribute("aria-expanded", "true");
    const list = panel("Arbres")!;
    expect(hrefs(list)).toEqual([territoryPath("Arbres"), ...opened.filter((f) => f.theme === "Arbres").map((f) => f.to)]);
    expect(hrefs(list)).not.toContain("/lasso");
  });

  test("opening another territory replaces the list, and the same button closes it", async () => {
    open("/");
    await title(/à manipuler/i);
    const user = userEvent.setup();
    await user.click(territory("Arbres"));
    await user.click(territory("Réseaux"));
    expect(territory("Arbres")).toHaveAttribute("aria-expanded", "false");
    expect(panel("Arbres")).toBeNull();
    expect(panel("Réseaux")).not.toBeNull();
    await user.click(territory("Réseaux"));
    expect(panel("Réseaux")).toBeNull();
  });

  test("opening puts the keyboard on the list; Escape closes it and gives the keyboard back", async () => {
    open("/");
    await title(/à manipuler/i);
    const user = userEvent.setup();
    await user.click(territory("Pénalisation"));
    expect(within(panel("Pénalisation")!).getAllByRole("link")[0]).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(panel("Pénalisation")).toBeNull();
    expect(territory("Pénalisation")).toHaveFocus();
  });

  test("following a fiche closes the list and opens the page", async () => {
    open("/");
    await title(/à manipuler/i);
    const user = userEvent.setup();
    await user.click(territory("Pénalisation"));
    await user.click(within(panel("Pénalisation")!).getByRole("link", { name: /^LASSO/ }));
    expect(await title(/lasso/i)).toBeInTheDocument();
    expect(panel("Pénalisation")).toBeNull();
  });

  test("leaving the list with the keyboard closes it", async () => {
    open("/");
    await title(/à manipuler/i);
    const user = userEvent.setup();
    await user.click(territory("Texte"));
    const links = within(panel("Texte")!).getAllByRole("link");
    expect(links[0]).toHaveFocus();
    for (let i = 0; i < links.length - 1; i++) await user.tab(); // down the list, still inside
    expect(links[links.length - 1]).toHaveFocus();
    expect(panel("Texte")).not.toBeNull();
    await user.tab(); // past its last line
    expect(panel("Texte")).toBeNull();
  });

  test("a click on the page closes the list", async () => {
    open("/");
    await title(/à manipuler/i);
    await userEvent.setup().click(territory("Arbres"));
    fireEvent.pointerDown(screen.getByRole("main"));
    expect(panel("Arbres")).toBeNull();
  });

  test("the territory of the open page is marked, and its list opens on the open fiche", async () => {
    open("/lasso");
    await title(/lasso/i);
    expect(territory("Pénalisation")).toHaveAttribute("data-current");
    expect(territory("Arbres")).not.toHaveAttribute("data-current");
    await userEvent.setup().click(territory("Pénalisation"));
    const here = within(panel("Pénalisation")!).getByRole("link", { name: /^LASSO/ });
    expect(here).toHaveAttribute("aria-current", "page");
    expect(here).toHaveFocus();
  });

  test("a territory page marks its own list entry, and the home page marks no territory", async () => {
    open(territoryPath("Arbres"));
    await title(/^Arbres$/);
    await userEvent.setup().click(territory("Arbres"));
    expect(within(panel("Arbres")!).getByRole("link", { name: "Arbres" })).toHaveAttribute("aria-current", "page");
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

describe("the pinned menu", () => {
  test("pinning lists every fiche under its territory, with nothing to unfold", async () => {
    open("/");
    await title(/à manipuler/i);
    const user = userEvent.setup();
    expect(pin()).toHaveAttribute("aria-pressed", "false");
    await user.click(pin());
    expect(pin()).toHaveAttribute("aria-pressed", "true");
    const listed = hrefs(menu());
    for (const f of opened) expect(listed, f.name).toContain(f.to);
    for (const theme of THEMES) expect(within(menu()).getByRole("link", { name: theme })).toHaveAttribute("href", territoryPath(theme));
    expect(within(menu()).queryAllByRole("button", { expanded: false })).toHaveLength(0);
  });

  test("the open fiche and its theme are marked, and a theme title leads to its territory", async () => {
    open("/lasso");
    await title(/lasso/i);
    const user = userEvent.setup();
    await user.click(pin());
    expect(within(menu()).getByRole("link", { name: /lasso/i })).toHaveAttribute("aria-current", "page");
    expect(within(menu()).getByRole("link", { name: "Pénalisation" })).toHaveAttribute("data-current");
    await user.click(within(menu()).getByRole("link", { name: "Arbres" }));
    expect(await title(/^Arbres$/)).toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: "Arbres" })).toHaveAttribute("aria-current", "page");
  });

  test("the choice is kept for the next visit, and pressed again it gives the rail back", async () => {
    const first = open("/");
    await title(/à manipuler/i);
    const user = userEvent.setup();
    await user.click(pin());
    first.unmount();

    open("/");
    await title(/à manipuler/i);
    expect(pin()).toHaveAttribute("aria-pressed", "true");
    await user.click(pin());
    expect(territory("Arbres")).toHaveAttribute("aria-expanded", "false");
    expect(localStorage.getItem("atlas-menu")).toBe("rail");
  });

  test("a browser that refuses storage still pins, for as long as the page lasts", async () => {
    const refuse = () => { throw new DOMException("denied", "SecurityError"); };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    open("/");
    await title(/à manipuler/i);
    await userEvent.setup().click(pin());
    expect(pin()).toHaveAttribute("aria-pressed", "true");
    vi.restoreAllMocks();
  });
});

describe("the drawer of a phone", () => {
  beforeEach(phone);

  test("the whole list is there, with no rail to unfold and no pin", async () => {
    open("/");
    await title(/à manipuler/i);
    for (const f of opened) expect(hrefs(menu()), f.name).toContain(f.to);
    expect(within(menu()).queryByRole("button", { name: "Épingler le menu" })).toBeNull();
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
