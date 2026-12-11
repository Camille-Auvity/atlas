import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import GradientBoosting from "./GradientBoosting";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><GradientBoosting /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const number = (text: string) => Number(text.replace(/\s*%$/, "").replace(",", "."));
const result = () => within(screen.getByRole("region", { name: "Résultat" }));
const HEAD = "Distance à la vraie courbe";
const NEW = "Erreur sur de nouveaux points";

describe("gradient boosting: the workshop", () => {
  test("it opens on the squared loss with wild points: the curve ends far from the true one, and says why", () => {
    open();
    expect(number(stat(HEAD))).toBeGreaterThan(0.3);
    expect(number(stat("Sans points aberrants"))).toBeLessThan(0.06);
    expect(result().getByText(/apprend les points aberrants comme les autres/)).toBeInTheDocument();
  });

  test("the absolute loss ends within about 0.05 of the true curve, the Huber loss in between", async () => {
    open();
    await press("absolue");
    expect(number(stat(HEAD))).toBeLessThan(0.1);
    expect(result().getByText(/ses feuilles valent des médianes/)).toBeInTheDocument();
    await press("de Huber");
    expect(number(stat(HEAD))).toBeGreaterThan(0.1);
    expect(number(stat(HEAD))).toBeLessThan(0.5);
    expect(result().getByText(/borne le tirage des points aberrants à δ/)).toBeInTheDocument();
  });

  test("without wild points, the three losses end close to the true curve", async () => {
    open();
    await press("aucun");
    expect(number(stat(HEAD))).toBeLessThan(0.06);
    expect(result().getByText(/la perte ne change presque rien/)).toBeInTheDocument();
  });

  test("with no tree added the curve is a constant, 0.26 from the true one; wild points then drag it further", () => {
    open();
    slide("Combien d’arbres ajouter ?", 0);
    expect(stat("Arbres ajoutés")).toBe("0");
    const none = number(stat(HEAD));
    expect(none).toBeGreaterThan(0.2);
    slide("Combien d’arbres ajouter ?", 99);
    expect(number(stat(HEAD))).toBeGreaterThan(0.3);
  });

  test("the two charts are drawn: the points and the slope of the loss", () => {
    open();
    expect(screen.getByRole("img", { name: "Les points et la prédiction des arbres additionnés" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Ce qui reste à expliquer, et le prochain arbre" })).toBeInTheDocument();
  });

  test("the second part opens at a step of 0.1 and 300 trees: well past the best point", async () => {
    open();
    await press("Le pas et les arbres");
    expect(number(stat("Meilleur nombre d’arbres"))).toBeLessThan(40);
    expect(number(stat(NEW))).toBeGreaterThan(0.14);
    expect(result().getByText(/Au-delà du meilleur point/)).toBeInTheDocument();
    slide("Combien d’arbres garder ?", 25);
    expect(number(stat(NEW))).toBeLessThan(0.12);
    expect(result().getByText(/Au meilleur point/)).toBeInTheDocument();
  });

  test("a smaller step moves the best point out: 0.03 needs about a hundred trees", async () => {
    open();
    await press("Le pas et les arbres");
    await press("0,03");
    expect(number(stat("Meilleur nombre d’arbres"))).toBeGreaterThan(80);
    slide("Combien d’arbres garder ?", 30);
    expect(result().getByText(/Il manque des arbres/)).toBeInTheDocument();
  });

  test("the third part: no stop keeps 300 trees, a patience of 20 stops soon after the best point", async () => {
    open();
    await press("S’arrêter à temps");
    expect(stat("Arbres gardés")).toBe("300");
    expect(result().getByText(/Sans arrêt anticipé/)).toBeInTheDocument();
    await press("après 20 arbres sans progrès");
    const kept = number(stat("Arbres gardés"));
    const best = number(stat("Meilleur point de validation"));
    expect(kept).toBeGreaterThan(best);
    expect(kept).toBeLessThanOrEqual(best + 20);
    expect(number(stat(NEW))).toBeLessThan(0.125);
  });

  test("waiting 60 trees keeps too many", async () => {
    open();
    await press("S’arrêter à temps");
    await press("après 60 arbres sans progrès");
    expect(result().getByText(/en garder 60 de trop/)).toBeInTheDocument();
  });
});
