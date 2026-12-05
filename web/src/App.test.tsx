import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import App from "./App";
import { FICHES, THEMES } from "./lib/catalog";

const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const menu = () => screen.getByRole("navigation", { name: /navigation principale/i });
const fold = (theme: string) => within(menu()).getByRole("button", { name: theme });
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

  test("the gallery shows one point per fiche", async () => {
    open("/fiches");
    await title(/toutes les fiches/i);
    const map = screen.getByRole("group", { name: /Carte des fiches/ });
    expect(within(map).getAllByRole("link")).toHaveLength(FICHES.length);
  });

  test("the gallery search ignores accents", async () => {
    open("/fiches");
    const user = userEvent.setup();
    await user.type(await screen.findByRole("searchbox"), "foret");
    expect(screen.getAllByRole("link", { name: /^Forêt aléatoire/ })).toHaveLength(1);
    expect(screen.getByText("1 fiche sur 32")).toBeInTheDocument();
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
});

describe("side menu", () => {
  test("a theme unfolds to its fiches, which stay one click apart", async () => {
    open("/");
    const user = userEvent.setup();
    expect(THEMES.map((t) => fold(t).getAttribute("aria-expanded"))).toEqual(THEMES.map(() => "false"));
    expect(within(menu()).queryByRole("link", { name: /lasso/i })).not.toBeInTheDocument();

    await user.click(fold("Pénalisation"));
    await user.click(within(menu()).getByRole("link", { name: /lasso/i }));
    expect(await title(/lasso/i)).toBeInTheDocument();
    expect(within(menu()).getByRole("link", { name: /lasso/i })).toHaveAttribute("aria-current", "page");

    await user.click(within(menu()).getByRole("link", { name: /elastic net/i }));
    expect(await title(/elastic net/i)).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: /part pour l1/i })).toBeInTheDocument();
  });

  test("the theme of the open page is unfolded, and can be folded again", async () => {
    open("/k-means");
    await title(/k-means/i);
    expect(fold("Non supervisé")).toHaveAttribute("aria-expanded", "true");
    expect(fold("Arbres")).toHaveAttribute("aria-expanded", "false");
    await userEvent.setup().click(fold("Non supervisé"));
    expect(fold("Non supervisé")).toHaveAttribute("aria-expanded", "false");
  });

  test("a theme opened by hand stays open while another page is visited", async () => {
    open("/");
    const user = userEvent.setup();
    await user.click(fold("Arbres"));
    await user.click(within(menu()).getByRole("link", { name: "Toutes les fiches" }));
    await title(/toutes les fiches/i);
    expect(fold("Arbres")).toHaveAttribute("aria-expanded", "true");
  });

  test("a folded theme unfolds again when one of its pages is reached from elsewhere", async () => {
    open("/k-means");
    await title(/k-means/i);
    const user = userEvent.setup();
    await user.click(fold("Non supervisé"));
    await user.click(within(screen.getByRole("navigation", { name: /fiches du thème/i })).getByRole("link", { name: /régimes/i }));
    await title(/régimes/i);
    expect(fold("Non supervisé")).toHaveAttribute("aria-expanded", "true");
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
