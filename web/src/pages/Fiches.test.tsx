import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import Fiches from "./Fiches";

const open = () => render(<MemoryRouter><Fiches /></MemoryRouter>);
const count = () => screen.getByText(/fiches? sur 20/).textContent;
const narrow = (matches: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches, media: query, addEventListener: () => {}, removeEventListener: () => {} }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the gallery, drawn as a map", () => {
  test("every fiche is a point on the map, named with its theme and level", () => {
    open();
    const map = screen.getByRole("group", { name: /Carte des fiches/ });
    expect(within(map).getAllByRole("link")).toHaveLength(20);
    expect(within(map).getByRole("link", { name: "Elastic Net, Pénalisation, Avancé" })).toHaveAttribute("href", "/elastic-net");
  });

  test("pointing at a fiche shows it beside the map, with a way in", async () => {
    open();
    expect(screen.getByText(/Posez le curseur sur un point/)).toBeInTheDocument();
    await userEvent.setup().hover(screen.getByRole("link", { name: /^LASSO/ }));
    expect(screen.getByRole("heading", { name: "LASSO (L1)" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ouvrir la fiche" })).toHaveAttribute("href", "/lasso");
  });

  test("the search keeps the matching points and quiets the others", async () => {
    open();
    await userEvent.setup().type(screen.getByRole("searchbox", { name: "Chercher une méthode" }), "forêt");
    expect(count()).toBe("1 fiche sur 20");
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /^Forêt aléatoire/ })).not.toHaveAttribute("aria-hidden");
    expect(document.querySelectorAll(".spot.off")).toHaveLength(19);
  });

  test("a level and a theme combine, and an empty result says what to do", async () => {
    open();
    const user = userEvent.setup();
    await user.click(within(screen.getByRole("group", { name: "Filtrer par niveau" })).getByRole("button", { name: "Avancé" }));
    expect(count()).toBe("5 fiches sur 20");
    await user.click(within(screen.getByRole("group", { name: "Filtrer par thème" })).getByRole("button", { name: "Fondations" }));
    expect(count()).toBe("0 fiche sur 20");
    expect(screen.getByText(/Aucune fiche ne correspond/)).toBeInTheDocument();
  });

  test("a preview of a fiche the filters have since hidden is not kept", async () => {
    open();
    const user = userEvent.setup();
    await user.hover(screen.getByRole("link", { name: /^LASSO/ }));
    await user.click(within(screen.getByRole("group", { name: "Filtrer par niveau" })).getByRole("button", { name: "Avancé" }));
    expect(screen.queryByRole("heading", { name: "LASSO (L1)" })).not.toBeInTheDocument();
  });

  test("the key explains the dashed route and the rings", () => {
    open();
    expect(screen.getByText(/Parcours conseillé/)).toBeInTheDocument();
    expect(screen.getByText(/Un anneau de plus à chaque niveau/)).toBeInTheDocument();
  });
});

describe("the gallery on a narrow screen", () => {
  test("the same fiches are a route read downwards, one stretch per theme", () => {
    narrow(true);
    open();
    expect(screen.queryByRole("group", { name: /Carte des fiches/ })).not.toBeInTheDocument();
    const stretch = screen.getByRole("region", { name: "Pénalisation" });
    expect(within(stretch).getAllByRole("listitem")).toHaveLength(3);
    expect(within(stretch).getByRole("link", { name: /LASSO/ })).toHaveAttribute("href", "/lasso");
    expect(screen.getAllByRole("link")).toHaveLength(20);
  });

  test("a theme with no match disappears from the route", () => {
    narrow(true);
    open();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "kmeans" } });
    expect(screen.queryByRole("region", { name: "Pénalisation" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "k-means" } });
    expect(screen.getByRole("region", { name: "Non supervisé" })).toBeInTheDocument();
  });
});
