import { render, screen, within } from "@testing-library/react";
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
