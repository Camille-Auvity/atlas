import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "../App";
import { page } from "../lib/i18n";

const open = (path = "/") => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const menu = () => screen.getByRole("navigation", { name: /navigation principale/i });
const switcher = () => within(menu()).getByRole("group", { name: "Langue" });

beforeEach(() => { window.scrollTo = () => {}; });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.setItem("atlas-lang", "fr"); });

describe("the language switch", () => {
  test("it names each language in itself, and marks the one the page is in", async () => {
    open();
    await screen.findByRole("heading", { level: 1, name: /à manipuler/i });
    const [french, english] = within(switcher()).getAllByRole("button");
    expect(french).toHaveTextContent("Français");
    expect(french).toHaveAttribute("aria-pressed", "true");
    expect(french).toHaveAttribute("lang", "fr");
    expect(english).toHaveTextContent("English");
    expect(english).toHaveAttribute("aria-pressed", "false");
    expect(english).toHaveAttribute("lang", "en");
  });

  test("choosing English keeps the choice for the next visit and reloads the page", async () => {
    const reload = vi.spyOn(page, "reload").mockImplementation(() => {});
    open();
    await screen.findByRole("heading", { level: 1, name: /à manipuler/i });
    await userEvent.setup().click(within(switcher()).getByRole("button", { name: "English" }));
    expect(localStorage.getItem("atlas-lang")).toBe("en");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("choosing the language the page is already in does nothing", async () => {
    const reload = vi.spyOn(page, "reload").mockImplementation(() => {});
    open();
    await screen.findByRole("heading", { level: 1, name: /à manipuler/i });
    await userEvent.setup().click(within(switcher()).getByRole("button", { name: "Français" }));
    expect(reload).not.toHaveBeenCalled();
  });

  test("it is in the drawer of a phone as well", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("max-width: 960px"), media: query, addEventListener: () => {}, removeEventListener: () => {},
    }));
    open();
    await screen.findByRole("heading", { level: 1, name: /à manipuler/i });
    expect(within(switcher()).getAllByRole("button")).toHaveLength(2);
  });
});
