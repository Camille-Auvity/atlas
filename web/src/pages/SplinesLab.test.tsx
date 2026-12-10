import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import Splines from "./Splines";

// A click on the error chart lands near its right end.
vi.mock("../lib/svg", () => ({ svgPoint: () => [640, 100] }));

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Splines /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const HEAD = "Erreur sur des points neufs";
const SIZE = "Combien de coefficients ?";

describe("polynomials and splines: the workshop", () => {
  test("it opens on a polynomial of 6 coefficients, close to the floor the noise sets", () => {
    open();
    expect(stat("Coefficients")).toBe("6");
    expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/^Juste/)).toBeInTheDocument();
  });

  test("a line is too stiff, a polynomial of 18 coefficients too supple, and its training error falls", () => {
    open();
    const trained = () => Number(stat("Erreur d’entraînement").replace(",", "."));
    const before = trained();
    slide(SIZE, 2);
    expect(screen.getByText(/^Trop raide/)).toBeInTheDocument();
    slide(SIZE, 18);
    expect(screen.getByText(/^Trop souple/)).toBeInTheDocument();
    expect(trained()).toBeLessThan(before);
  });

  test("a cubic spline has knots, a polynomial none, and a natural spline has as many knots as coefficients", async () => {
    open();
    expect(stat("Nœuds")).toBe("0");
    await press("spline cubique");
    expect(stat("Nœuds")).toBe("2");
    await press("spline naturelle");
    expect(stat("Nœuds")).toBe("6");
  });

  test("with the same 18 coefficients, a spline does far better on fresh points than a polynomial", async () => {
    open();
    slide(SIZE, 18);
    const polynomial = stat(HEAD);
    await press("spline naturelle");
    expect(polynomial).not.toBe(stat(HEAD));
    expect(screen.queryByText(/^Trop souple/)).not.toBeInTheDocument();
  });

  test("the second part draws the error of the three families, and a click on it chooses the number of coefficients", async () => {
    open();
    await press("L’erreur selon les coefficients");
    expect(screen.getByRole("img", { name: /Erreur des trois familles/ })).toBeInTheDocument();
    expect([...screen.getByRole("region", { name: "Graphique" }).querySelectorAll(".legend b")].map((b) => b.textContent)).toEqual([
      "polynôme, points neufs", "spline cubique, points neufs", "spline naturelle, points neufs", "polynôme, entraînement",
    ]);
    const before = stat("Coefficients");
    const chart = screen.getByRole("img", { name: /Erreur des trois familles/ });
    fireEvent.pointerDown(chart);
    expect(stat("Coefficients")).not.toBe(before);
  });

  test("a new draw changes the points, and resetting brings the first ones back", async () => {
    open();
    const first = stat(HEAD);
    await userEvent.setup().click(screen.getByText("Un autre réglage"));
    await press("Nouveau tirage");
    expect(stat(HEAD)).not.toBe(first);
    await press("Réinitialiser");
    expect(stat(HEAD)).toBe(first);
  });
});

describe("polynomials and splines: the challenges", () => {
  test("a polynomial of 18 coefficients twists; fewer coefficients repair it", () => {
    open("/?moment=casser");
    expect(screen.getByText(/Avec 18 coefficients, un polynôme passe tout près des 24 points/)).toBeInTheDocument();
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(SIZE, 6);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("beyond the data, a natural spline stays near the true curve", async () => {
    open("/?moment=casser");
    await press("Une courbe qui s’envole hors des données");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("spline naturelle");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("with as many coefficients as points, more points repair the fit, and fewer points than coefficients bring the coefficients down", async () => {
    open("/?moment=casser");
    await press("Autant de coefficients que de points");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("60");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("14");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: SIZE })).toHaveAttribute("max", "14");
  });
});
