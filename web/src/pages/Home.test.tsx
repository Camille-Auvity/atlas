import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { FICHES } from "../lib/catalog";
import Home from "./Home";

const open = () => render(<MemoryRouter><Home /></MemoryRouter>);
const narrow = (matches: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches, media: query, addEventListener: () => {}, removeEventListener: () => {} }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the landing page", () => {
  test("it closes on the map of the fiches, with its sentence", () => {
    open();
    const section = screen.getByRole("heading", { name: "Ce que contient Atlas" }).closest("section")!;
    expect(within(section).getByText(/28 méthodes en 7 territoires/)).toBeInTheDocument();
    const map = within(section).getByRole("group", { name: /Carte des fiches/ });
    expect(within(map).getAllByRole("link")).toHaveLength(FICHES.length);
  });

  test("on a narrow screen it keeps the short list of fiches by theme", () => {
    narrow(true);
    open();
    const section = screen.getByRole("heading", { name: "Ce que contient Atlas" }).closest("section")!;
    expect(within(section).queryByRole("group", { name: /Carte des fiches/ })).not.toBeInTheDocument();
    expect(within(section).getAllByRole("listitem")).toHaveLength(7);
    expect(within(section).getByRole("link", { name: "Forêt aléatoire" })).toHaveAttribute("href", "/foret-aleatoire");
  });

  test("the contour lines behind the title are decoration only", () => {
    const { container } = open();
    expect(container.querySelector(".hero-contours")).toHaveAttribute("aria-hidden", "true");
  });
});
