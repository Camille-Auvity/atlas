import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Discriminant from "./Discriminant";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Discriminant /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const pct = (text: string) => Number(text.replace(/\s*%$/, "").replace(",", "."));
const HEAD = "Erreur sur des points neufs";
const names = () => [...screen.getByRole("region", { name: "Graphique" }).querySelectorAll(".legend b")].map((b) => b.textContent);

describe("discriminant analysis: the workshop", () => {
  test("it opens on LDA against a small round cloud inside a large one: a line cannot separate them", () => {
    open();
    expect(pct(stat(HEAD))).toBeGreaterThan(25);
    expect(pct(stat("QDA"))).toBeLessThan(pct(stat(HEAD)) - 8);
    expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/Une droite ne peut pas séparer un petit nuage/)).toBeInTheDocument();
  });

  test("QDA draws a curve around the small cloud and is wrong much less often", async () => {
    open();
    await press("QDA (une forme par classe)");
    expect(pct(stat(HEAD))).toBeLessThan(25);
    expect(pct(stat("LDA"))).toBeGreaterThan(pct(stat(HEAD)) + 8);
    expect(screen.getByText(/Les nuages n’ont pas la même forme : une frontière courbe les sépare/)).toBeInTheDocument();
  });

  test("on clouds of the same shape, the two models are about as good", async () => {
    open();
    await press("même forme, décalés");
    expect(Math.abs(pct(stat(HEAD)) - pct(stat("QDA")))).toBeLessThan(5);
    expect(pct(stat("Centre le plus proche"))).toBeGreaterThan(pct(stat(HEAD)));
  });

  test("the nearest-centre rule is drawn on request, and named in the legend", async () => {
    open();
    expect(names()).not.toContain("la règle du centre le plus proche");
    await userEvent.setup().click(screen.getByText("Un autre réglage"));
    await press("Montrer le centre le plus proche");
    expect(names()).toContain("la règle du centre le plus proche");
  });

  test("a new draw changes the errors, and resetting brings the first ones back", async () => {
    open();
    const first = stat("Erreur sur les points d’entraînement");
    await userEvent.setup().click(screen.getByText("Un autre réglage"));
    await press("Nouveau tirage");
    expect(stat("Erreur sur les points d’entraînement")).not.toBe(first);
    await press("Réinitialiser");
    expect(stat("Erreur sur les points d’entraînement")).toBe(first);
  });

  test("the second part opens on 6 points per class: QDA is the worse of the two, averaged over 30 draws", async () => {
    open();
    await press("Peu de points, classes déséquilibrées");
    expect(screen.getByText("Erreur moyenne sur 30 tirages", { selector: "dt" })).toBeInTheDocument();
    expect(pct(stat("QDA"))).toBeGreaterThan(pct(stat("LDA")) + 2);
    expect(screen.getByText(/QDA estime une covariance par classe/)).toBeInTheDocument();
  });

  test("with 100 points per class the two models are as good", async () => {
    open();
    await press("Peu de points, classes déséquilibrées");
    await press("100");
    expect(Math.abs(pct(stat("QDA")) - pct(stat("LDA")))).toBeLessThan(1.5);
    expect(screen.getByText(/à peu près autant\. Assez de points/)).toBeInTheDocument();
  });

  test("with a rare class, equal priors answer it far too often; estimated priors miss part of it", async () => {
    open();
    await press("Peu de points, classes déséquilibrées");
    await press("90 / 10");
    expect(screen.getByText(/la frontière est trop proche de la grande classe/)).toBeInTheDocument();
    expect(pct(stat(HEAD))).toBeGreaterThan(10);
    await press("estimées sur les points");
    expect(pct(stat(HEAD))).toBeLessThan(10);
    expect(screen.getByText(/une part de la petite classe est manquée/)).toBeInTheDocument();
  });
});

describe("discriminant analysis: the challenges", () => {
  test("a straight boundary for different shapes: QDA repairs it", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("QDA (une forme par classe)");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("too few points for QDA: LDA, or more points, repair it", async () => {
    open("/?moment=casser");
    await press("Trop peu de points pour QDA");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("LDA (une forme commune)");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("QDA (une forme par classe)");
    await press("20");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("unbalanced classes: estimated priors repair it", async () => {
    open("/?moment=casser");
    await press("Des classes déséquilibrées");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("estimées sur les points");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });
});
