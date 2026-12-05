import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { FICHES, type Theme } from "../lib/catalog";
import { REST } from "../lib/usePreviewed";
import Territory from "./Territory";

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/carte/:slug" element={<Territory />} />
        <Route path="/fiches" element={<h1>Toutes les fiches</h1>} />
      </Routes>
    </MemoryRouter>,
  );
const narrow = (matches: boolean) =>
  vi.stubGlobal("matchMedia", (query: string) => ({ matches, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
const of = (theme: Theme) => FICHES.filter((f) => f.theme === theme);
const map = (theme: Theme) => screen.getByRole("group", { name: `Carte du territoire ${theme}` });
const ADVANCED = "niveau=Avanc%C3%A9";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("a territory seen up close", () => {
  test("its fiches are points on its own map, named with theme and level", () => {
    open("/carte/reseaux");
    expect(screen.getByRole("heading", { level: 1, name: "Réseaux" })).toBeInTheDocument();
    expect(document.title).toBe("Atlas — Réseaux");
    expect(within(map("Réseaux")).getAllByRole("link")).toHaveLength(of("Réseaux").length);
    expect(within(map("Réseaux")).getByRole("link", { name: "Perceptron, Réseaux, Débutant" })).toHaveAttribute("href", "/perceptron");
  });

  test("pointing at a fiche shows it, with a way in", async () => {
    open("/carte/penalisation");
    expect(screen.getByText(/Posez le curseur sur un point/)).toBeInTheDocument();
    await userEvent.setup().hover(screen.getByRole("link", { name: /^LASSO/ }));
    expect(screen.getByRole("heading", { name: "LASSO (L1)" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ouvrir la fiche" })).toHaveAttribute("href", "/lasso");
  });

  test("a point crossed on the way down to the preview does not take it over, one rested on does", async () => {
    open("/carte/penalisation");
    const user = userEvent.setup();
    const shownName = () => document.querySelector(".preview h2")?.textContent;
    await user.hover(screen.getByRole("link", { name: /^Ridge/ }));
    await user.hover(screen.getByRole("link", { name: /^LASSO/ }));
    await user.hover(document.querySelector(".preview")!);
    await act(() => new Promise((done) => setTimeout(done, REST * 2)));
    expect(shownName()).toBe("Ridge (L2)");
    await user.hover(screen.getByRole("link", { name: /^LASSO/ }));
    expect(await screen.findByRole("heading", { name: "LASSO (L1)" })).toBeInTheDocument();
  });

  test("a level dims the points it leaves out, and takes them out of reach", () => {
    open(`/carte/reseaux?${ADVANCED}`);
    const kept = of("Réseaux").filter((f) => f.level === "Avancé").length;
    expect(within(map("Réseaux")).getAllByRole("link")).toHaveLength(kept);
    expect(document.querySelectorAll(".spot.off")).toHaveLength(of("Réseaux").length - kept);
    expect(screen.getByText(`${kept} fiches sur ${of("Réseaux").length} dans ce territoire`)).toBeInTheDocument();
  });

  test("a level that leaves nothing says so, and the ways out keep it", () => {
    open(`/carte/fondations?${ADVANCED}`);
    expect(screen.getByText(`0 fiche sur ${of("Fondations").length} dans ce territoire`)).toBeInTheDocument();
    expect(screen.getByText("Aucune fiche de ce niveau dans ce territoire.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "← Tous les territoires" })).toHaveAttribute("href", `/fiches?${ADVANCED}`);
    expect(screen.getByRole("link", { name: "Territoire suivant : Régression" })).toHaveAttribute("href", `/carte/regression?${ADVANCED}`);
  });

  test("the first territory has nothing before it, the last nothing after", () => {
    open("/carte/fondations");
    expect(screen.queryByRole("link", { name: /Territoire précédent/ })).not.toBeInTheDocument();
    cleanup();
    open("/carte/texte");
    expect(screen.queryByRole("link", { name: /Territoire suivant/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Territoire précédent : Non supervisé" })).toHaveAttribute("href", "/carte/non-supervise");
  });

  test("passing to the next territory draws it, without the fiche that was pointed at", async () => {
    open("/carte/penalisation");
    const user = userEvent.setup();
    await user.hover(screen.getByRole("link", { name: /^LASSO/ }));
    await user.click(screen.getByRole("link", { name: "Territoire suivant : Arbres" }));
    expect(map("Arbres")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "LASSO (L1)" })).not.toBeInTheDocument();
  });

  test("the search looks through all of Atlas and leaves the map as it is", async () => {
    open("/carte/reseaux");
    await userEvent.setup().type(screen.getByRole("searchbox", { name: "Chercher une méthode" }), "lasso");
    const results = screen.getByRole("list", { name: "Fiches trouvées" });
    expect(within(results).getByRole("link", { name: "LASSO (L1) · Intermédiaire" })).toHaveAttribute("href", "/lasso");
    expect(screen.getByText(/fiches? trouvées?/)).toBeInTheDocument();
    expect(document.querySelectorAll(".spot.off")).toHaveLength(0);
  });

  test("a search that names nothing says what to do", async () => {
    open("/carte/reseaux");
    await userEvent.setup().type(screen.getByRole("searchbox"), "zzzz");
    expect(screen.getByText("Aucune fiche ne correspond. Essayez un autre mot.")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Fiches trouvées" })).not.toBeInTheDocument();
  });

  test("on a narrow screen, the territory is read downwards, without a map", () => {
    narrow(true);
    open("/carte/arbres");
    expect(screen.queryByRole("group", { name: /Carte du territoire/ })).not.toBeInTheDocument();
    const stretch = screen.getByRole("region", { name: "Arbres" });
    expect(within(stretch).getAllByRole("listitem")).toHaveLength(of("Arbres").length);
    expect(screen.getAllByRole("region")).toHaveLength(1);
    expect(screen.getAllByRole("heading", { name: "Arbres" })).toHaveLength(1);
  });

  test("an address that names no territory goes back to all of them", () => {
    open("/carte/xyz");
    expect(screen.getByRole("heading", { level: 1, name: "Toutes les fiches" })).toBeInTheDocument();
  });
});
