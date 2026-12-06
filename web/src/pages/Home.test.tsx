import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { FICHES, THEMES } from "../lib/catalog";
import Home from "./Home";

const open = () => render(<MemoryRouter><Home /></MemoryRouter>);
const narrow = (matches: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
const territories = () => screen.getByRole("heading", { name: "Ce que contient Atlas" }).closest("section")!;
const demos = () => screen.getByRole("region", { name: "Deux modèles à manipuler" });
const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the landing page", () => {
  test("it says what Atlas is, and leads to every fiche from the first screen", () => {
    open();
    const title = screen.getByRole("heading", { level: 1, name: "Le machine learning, à manipuler." });
    const all = screen.getByRole("link", { name: `Voir les ${FICHES.length} fiches` });
    expect(all).toHaveAttribute("href", "/fiches");
    // Both sit in the opening band, before the territories.
    expect(before(title, territories())).toBe(true);
    expect(before(all, territories())).toBe(true);
  });

  test("the territories come right after, before the two models", () => {
    open();
    expect(before(territories(), demos())).toBe(true);
  });

  test("the territories are a map of the fiches, with its sentence", () => {
    open();
    expect(within(territories()).getByText(
      `${FICHES.length} méthodes en ${THEMES.length} territoires. Entrez dans un territoire pour voir ses fiches, dans l’ordre conseillé.`,
    )).toBeInTheDocument();
    const map = within(territories()).getByRole("group", { name: /Carte des fiches/ });
    expect(within(map).getAllByRole("link")).toHaveLength(THEMES.length);
  });

  test("on a narrow screen they are tiles in their order, not the map of every fiche", () => {
    narrow(true);
    open();
    expect(within(territories()).queryByRole("group", { name: /Carte des fiches/ })).not.toBeInTheDocument();
    const tiles = within(territories()).getByRole("list", { name: "Territoires" });
    const links = within(tiles).getAllByRole("link");
    expect(links).toHaveLength(THEMES.length);
    expect(links.map((a) => a.getAttribute("aria-label")?.split(",")[0])).toEqual(THEMES);
    expect(within(tiles).getByRole("link", { name: /^Arbres, / })).toHaveAttribute("href", "/carte/arbres");
  });

  test("two models to play with sit side by side under the territories, each with the way to its fiche", () => {
    open();
    const pair = demos();
    expect(pair.querySelectorAll("article")).toHaveLength(2);
    expect(within(pair).getByRole("img", { name: /classifieur logistique/i })).toBeInTheDocument();
    expect(within(pair).getByRole("img", { name: /deux vallées vues de dessus/i })).toBeInTheDocument();
    expect(within(pair).getByRole("link", { name: "Comprendre ce classifieur" })).toHaveAttribute("href", "/regression-logistique");
    expect(within(pair).getByRole("link", { name: "Explorer la montagne" })).toHaveAttribute("href", "/montagne-du-gradient");
  });

  test("the contour lines behind the title are decoration only", () => {
    const { container } = open();
    expect(container.querySelector(".hero-contours")).toHaveAttribute("aria-hidden", "true");
  });
});
