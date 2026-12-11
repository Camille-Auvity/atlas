import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import GaussianProcess from "./GaussianProcess";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><GaussianProcess /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const number = (text: string) => Number(text.replace(/\s*%$/, "").replace(",", ".").replace("−", "-"));
const result = () => within(screen.getByRole("region", { name: "Résultat" }));
const SEEN = "Combien de points a-t-on vus ?";
const REACH = "Quelle portée (ℓ) ?";
const AMPLITUDE = "Quelle amplitude (σ) ?";
const NOISE = "Quel bruit supposé ?";
const GAP = "Incertitude dans le trou";

describe("Gaussian process: the workshop", () => {
  test("with no point seen the uncertainty is the prior's everywhere; with all of them it falls on the points and stays high beyond", () => {
    open();
    slide(SEEN, 0);
    expect(number(stat(GAP))).toBeCloseTo(number(stat("Avant tout point (le prior)")), 2);
    expect(result().getByText(/^Aucun point vu/)).toBeInTheDocument();
    slide(SEEN, 5);
    expect(number(stat("Sur un point vu"))).toBeLessThan(0.3);
    expect(number(stat(GAP))).toBeGreaterThan(0.4);
    expect(number(stat(GAP))).toBeLessThan(0.6);
    expect(number(stat("Au-delà des points"))).toBeGreaterThan(0.85);
    expect(result().getByText(/presque celle du prior/)).toBeInTheDocument();
  });

  test("each point seen lowers the uncertainty in the gap, down to a limit", () => {
    open();
    let previous = Infinity;
    for (let i = 0; i < 6; i++) {
      slide(SEEN, i);
      const gap = number(stat(GAP));
      expect(gap).toBeLessThanOrEqual(previous + 1e-9);
      previous = gap;
    }
  });

  test("a longer reach keeps the uncertainty low further from the points", () => {
    open();
    slide(SEEN, 5);
    slide(REACH, 5);
    expect(number(stat("Au-delà des points"))).toBeLessThan(0.7);
    expect(result().getByText(/la portée est longue/)).toBeInTheDocument();
  });

  test("the three settings: the opening ones hold the curve and the band, each wrong one breaks something and says what", async () => {
    open();
    await press("Les trois réglages");
    expect(number(stat("Distance à la vraie courbe"))).toBeLessThan(0.2);
    expect(number(stat("Bande de 95 % : part des nouveaux points dedans"))).toBeGreaterThan(90);
    expect(result().getByText(/tiennent ensemble/)).toBeInTheDocument();
    slide(NOISE, 0);
    expect(number(stat("Bande de 95 % : part des nouveaux points dedans"))).toBeLessThan(10);
    expect(result().getByText(/Le bruit supposé \(0,01\) est trop petit/)).toBeInTheDocument();
    slide(NOISE, 3);
    slide(REACH, 0);
    expect(result().getByText(/La portée \(0,1\) est trop courte/)).toBeInTheDocument();
    slide(REACH, 5);
    expect(result().getByText(/La portée \(3,2\) est trop longue/)).toBeInTheDocument();
    slide(REACH, 3);
    slide(AMPLITUDE, 0);
    expect(result().getByText(/L’amplitude \(0,2\) est trop faible/)).toBeInTheDocument();
  });

  test("the evidence keeps a pair whose band is honest, though another pair is nearer the true curve", async () => {
    open();
    await press("Les choisir");
    expect(result().getByText(/^Le couple de plus forte vraisemblance/)).toBeInTheDocument();
    expect(stat("Couple le plus vraisemblable")).toBe("ℓ = 0,8, bruit 0,2");
    expect(number(stat("Bande de 95 % : part des nouveaux points dedans"))).toBeGreaterThan(90);
    slide(REACH, 4);
    slide(NOISE, 2);
    expect(number(stat("Distance à la vraie courbe"))).toBeLessThan(0.1);
    expect(result().getByText(/La bande est trop étroite/)).toBeInTheDocument();
  });

  test("a click on a cell of the grid picks its pair", async () => {
    open();
    await press("Les choisir");
    await userEvent.setup().click(screen.getByRole("button", { name: /^ℓ = 0,1, bruit 0,01 : vraisemblance/ }));
    expect(number(stat("Vraisemblance"))).toBeLessThan(-50);
    expect(result().getByText(/La bande est trop étroite/)).toBeInTheDocument();
  });
});

describe("Gaussian process: the challenges", () => {
  test("each broken setting is repaired by its own control", () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(REACH, 3);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

    return userEvent.setup().click(screen.getByRole("button", { name: "Un bruit supposé nul" })).then(async () => {
      expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
      slide(NOISE, 3);
      expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
      await press("Une amplitude trop faible");
      expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
      slide(AMPLITUDE, 2);
      expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    });
  });

  test("the memo points to the kernel SVM and to linear regression", () => {
    open("/?moment=memo");
    const seeAlso = screen.getByRole("heading", { name: "Voir aussi" }).closest("section")!;
    expect(within(seeAlso).getByRole("link", { name: "SVM à noyau" })).toHaveAttribute("href", "/svm-noyau");
    expect(within(seeAlso).getByRole("link", { name: "Régression linéaire" })).toHaveAttribute("href", "/regression-lineaire");
  });
});
