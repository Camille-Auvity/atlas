import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { FICHES, THEMES } from "../lib/catalog";
import Home from "./Home";

const open = () => render(<MemoryRouter><Home /></MemoryRouter>);
const narrow = (matches: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches, media: query, addEventListener: () => {}, removeEventListener: () => {} }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the landing page", () => {
  test("it closes on the map of the territories, with its sentence", () => {
    open();
    const section = screen.getByRole("heading", { name: "Ce que contient Atlas" }).closest("section")!;
    expect(within(section).getByText(
      `${FICHES.length} méthodes en ${THEMES.length} territoires. Entrez dans un territoire pour voir ses fiches, dans l’ordre conseillé.`,
    )).toBeInTheDocument();
    const map = within(section).getByRole("group", { name: /Carte des fiches/ });
    expect(within(map).getAllByRole("link")).toHaveLength(THEMES.length);
  });

  test("on a narrow screen it lists the territories instead of every fiche", () => {
    narrow(true);
    open();
    const section = screen.getByRole("heading", { name: "Ce que contient Atlas" }).closest("section")!;
    expect(within(section).queryByRole("group", { name: /Carte des fiches/ })).not.toBeInTheDocument();
    expect(within(section).getAllByRole("listitem")).toHaveLength(THEMES.length);
    expect(within(section).getByRole("link", { name: /^Arbres, / })).toHaveAttribute("href", "/carte/arbres");
  });

  test("the contour lines behind the title are decoration only", () => {
    const { container } = open();
    expect(container.querySelector(".hero-contours")).toHaveAttribute("aria-hidden", "true");
  });
});
