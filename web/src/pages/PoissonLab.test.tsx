import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Poisson from "./Poisson";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Poisson /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const read = (text: string) => Number(text.replace("−", "-").replace(",", "."));
const card = () => screen.getByRole("region", { name: "Résultat" });

describe("Poisson regression: the workshop", () => {
  test("it opens on a Poisson fit: a positive mean, and a factor per unit of x well above 1", () => {
    open();
    expect(read(stat("Plus petite valeur prédite"))).toBeGreaterThan(0);
    expect(read(stat("Facteur par unité de x"))).toBeGreaterThan(2);
    expect(within(card()).getByText(/^La moyenne reste positive/)).toBeInTheDocument();
  });

  test("a straight line goes negative at the left edge, and the sentence says so", async () => {
    open();
    await press("droite");
    expect(read(stat("Plus petite valeur prédite"))).toBeLessThan(0);
    expect(within(card()).getByText(/^Une droite prévoit jusqu’à −0,51 au bord gauche/)).toBeInTheDocument();
    expect(screen.getByText("Erreur de Poisson, pour comparer", { selector: "dt" })).toBeInTheDocument();
  });

  test("more dispersed counts raise the dispersion, and the sentence gives the scaled interval", async () => {
    open();
    const before = read(stat("Dispersion"));
    await press("plus dispersés");
    expect(read(stat("Dispersion"))).toBeGreaterThan(2 * before);
    expect(within(card()).getByText(/L’intervalle classique .* est trop étroit; corrigé|est trop étroit ; corrigé/)).toBeInTheDocument();
  });

  test("the legend names a curve per line, with the true mean on request", async () => {
    open();
    const names = () => [...screen.getByRole("region", { name: "Graphique" }).querySelectorAll(".legend b")].map((b) => b.textContent);
    expect(names()).toEqual(["régression de Poisson", "vraie moyenne", "comptes (au-delà de 15, posés en haut)"]);
    await userEvent.setup().click(screen.getByText("Un autre réglage"));
    await press("Cacher la vraie moyenne");
    expect(names()).not.toContain("vraie moyenne");
  });

  test("the second part opens on ignored times, a slope far too steep; accounting for them brings it back", async () => {
    open();
    await press("Les durées d’observation");
    expect(read(stat("Pente lue"))).toBeGreaterThan(read(stat("Vraie pente")) + 0.4);
    expect(within(card()).getByText(/^Les durées sont ignorées/)).toBeInTheDocument();
    await press("en tenir compte");
    expect(Math.abs(read(stat("Pente lue")) - read(stat("Vraie pente")))).toBeLessThan(0.25);
    expect(within(card()).getByText(/^Avec la durée en décalage/)).toBeInTheDocument();
  });

  test("a new draw changes the counts, and resetting brings the first ones back", async () => {
    open();
    const first = stat("Pente (échelle log)");
    await userEvent.setup().click(screen.getByText("Un autre réglage"));
    await press("Nouveau tirage");
    expect(stat("Pente (échelle log)")).not.toBe(first);
    await press("Réinitialiser");
    expect(stat("Pente (échelle log)")).toBe(first);
  });
});

describe("Poisson regression: the challenges", () => {
  test("a line predicts a negative count; a Poisson regression repairs it", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/Une droite ajustée par moindres carrés prévoit −0,51 appel au bord gauche/)).toBeInTheDocument();
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("Poisson");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("on overdispersed counts the classic interval is too narrow; the scaled one repairs it", async () => {
    open("/?moment=casser");
    await press("Des intervalles trop sûrs");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("corrigé par la dispersion");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("ignoring the observation times inflates the slope; an offset repairs it", async () => {
    open("/?moment=casser");
    await press("Des durées d’observation différentes");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("en tenir compte");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });
});
