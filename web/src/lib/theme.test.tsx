import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import page from "../../index.html?raw";
import App from "../App";

const shown = () => document.documentElement.dataset.theme;
const open = () => render(<MemoryRouter><App /></MemoryRouter>);
const choice = (name: string) => within(screen.getByRole("group", { name: "Apparence" })).getByRole("button", { name });
/** The script of index.html that runs before the app, as the browser would run it. */
const beforeTheApp = () => new Function(/<script>([\s\S]*?)<\/script>/.exec(page)![1])();

// jsdom does not scroll.
beforeEach(() => { window.scrollTo = () => {}; });

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.palette;
});

describe("light and dark", () => {
  test("the site starts dark, and the menu switches to light and back", async () => {
    open();
    const user = userEvent.setup();
    expect(shown()).toBe("dark");
    expect(choice("Sombre")).toHaveAttribute("aria-pressed", "true");

    await user.click(choice("Clair"));
    expect(shown()).toBe("light");
    expect(choice("Clair")).toHaveAttribute("aria-pressed", "true");
    expect(choice("Sombre")).toHaveAttribute("aria-pressed", "false");

    await user.click(choice("Sombre"));
    expect(shown()).toBe("dark");
  });

  test("the choice is still there on the next visit", async () => {
    const first = open();
    await userEvent.setup().click(choice("Clair"));
    first.unmount();
    delete document.documentElement.dataset.theme;

    open();
    expect(shown()).toBe("light");
    expect(choice("Clair")).toHaveAttribute("aria-pressed", "true");
  });

  test("a browser that refuses storage can still switch", async () => {
    const refuse = () => { throw new DOMException("denied", "SecurityError"); };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    open();
    await userEvent.setup().click(choice("Clair"));
    expect(shown()).toBe("light");
  });

  test("the saved theme is painted before the app loads", async () => {
    beforeTheApp();
    expect(shown()).toBe("dark");

    const first = open();
    await userEvent.setup().click(choice("Clair"));
    first.unmount();
    delete document.documentElement.dataset.theme;

    beforeTheApp();
    expect(shown()).toBe("light");
  });
});

// The theme menu is an easter egg, as in the sibling project Argus: nothing on screen announces it.
describe("the hidden theme menu", () => {
  const palette = () => document.documentElement.dataset.palette;
  const menu = () => screen.queryByRole("menu", { name: "Thème" });
  const pick = (name: string) => screen.getByRole("menuitemradio", { name });
  const mark = () => document.querySelector<HTMLElement>(".sidebar .brand-mark")!;
  const at = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

  test("typing « atlas » opens it, and typing it again closes it", async () => {
    open();
    const user = userEvent.setup();
    expect(menu()).toBeNull();
    await user.keyboard("atlas");
    expect(within(menu()!).getAllByRole("menuitemradio").map((b) => b.textContent)).toEqual(["Lagon", "Abysse", "Sienne", "Graphite", "Prune"]);
    expect(pick("Lagon")).toHaveAttribute("aria-checked", "true");
    expect(pick("Lagon")).toHaveFocus();
    await user.keyboard("ATLAS");
    expect(menu()).toBeNull();
  });

  test("three quick clicks on the mark open it; two do not, nor three slow ones", () => {
    let now = 1000;
    vi.spyOn(Date, "now").mockImplementation(() => now);
    open();
    fireEvent.click(mark());
    fireEvent.click(mark());
    expect(menu()).toBeNull();
    now += 5000;
    for (let i = 0; i < 3; i++) { fireEvent.click(mark()); now += 600; }
    expect(menu()).toBeNull();
    now += 5000;
    for (let i = 0; i < 3; i++) { fireEvent.click(mark()); now += 150; }
    expect(menu()).not.toBeNull();
  });

  test("the mark stays on the page it was clicked on; the name still leads home", async () => {
    at("/fiches");
    const user = userEvent.setup();
    await user.click(mark());
    expect(await screen.findByRole("searchbox")).toBeInTheDocument();
    expect(mark().closest("a")).toBeNull();
    expect(screen.getAllByRole("link", { name: "Atlas, accueil" })[0]).toHaveAttribute("href", "/");
  });

  test("picking a theme repaints the site, closes the menu, and is remembered", async () => {
    const first = open();
    const user = userEvent.setup();
    await user.keyboard("atlas");
    await user.click(pick("Graphite"));
    expect(palette()).toBe("graphite");
    expect(menu()).toBeNull();
    expect(shown()).toBe("dark"); // a theme is not an appearance: both still choose separately
    first.unmount();
    delete document.documentElement.dataset.palette;

    beforeTheApp();
    expect(palette()).toBe("graphite");
    open();
    await user.keyboard("atlas");
    expect(pick("Graphite")).toHaveAttribute("aria-checked", "true");
  });

  test("arrows move through it, and Escape or a click elsewhere closes it", async () => {
    open();
    const user = userEvent.setup();
    await user.keyboard("atlas{ArrowDown}");
    expect(pick("Abysse")).toHaveFocus();
    await user.keyboard("{ArrowUp}{ArrowUp}");
    expect(pick("Prune")).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(menu()).toBeNull();
    await user.keyboard("atlas");
    await user.click(screen.getByRole("main"));
    expect(menu()).toBeNull();
  });

  test("the word typed in a search box is a search, not the secret", async () => {
    at("/fiches");
    await userEvent.setup().type(await screen.findByRole("searchbox"), "atlas");
    expect(menu()).toBeNull();
  });

  test("a slider that kept the focus does not swallow the secret", async () => {
    at("/ridge?moment=atelier");
    const slider = await screen.findByRole("slider", { name: /force de pénalité/ });
    slider.focus();
    await userEvent.setup().keyboard("atlas");
    expect(menu()).not.toBeNull();
  });

  test("an unknown saved theme falls back to the first one, and refused storage still switches", async () => {
    localStorage.setItem("atlas-palette", "disparu");
    const first = open();
    expect(palette()).toBe("lagon");
    first.unmount();
    const refuse = () => { throw new DOMException("denied", "SecurityError"); };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    open();
    const user = userEvent.setup();
    await user.keyboard("atlas");
    await user.click(pick("Sienne"));
    expect(palette()).toBe("sienne");
  });
});
