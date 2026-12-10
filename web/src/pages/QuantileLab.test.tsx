import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Quantile from "./Quantile";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Quantile /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const TAU = "Quelle part des points sous la droite (τ) ?";
const HEAD = "Part des points neufs sous la droite";
const pct = (text: string) => Number(text.replace(/\s*%$/, "").replace(",", "."));

describe("quantile regression: the workshop", () => {
  test("it opens on the 90 % line, steeper than least squares, with about 90 % of fresh points under it", () => {
    open();
    expect(stat("Part visée (τ)")).toBe("90 %");
    expect(Number(stat("Pente de la droite").replace(",", "."))).toBeGreaterThan(Number(stat("Pente des moindres carrés").replace(",", ".")) + 0.3);
    expect(Math.abs(pct(stat(HEAD)) - 90)).toBeLessThan(10);
    expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/s’écarte de celle des moindres carrés/)).toBeInTheDocument();
  });

  test("the median has about the least squares slope, and about half the fresh points under it", () => {
    open();
    slide(TAU, 0.5);
    expect(stat("Part visée (τ)")).toBe("50 %");
    expect(Math.abs(pct(stat(HEAD)) - 50)).toBeLessThan(6);
    expect(screen.getByText(/ressemble à celle des moindres carrés/)).toBeInTheDocument();
  });

  test("the loss of the best line is the smallest for its own τ, and rises when τ moves away", () => {
    open();
    const loss = () => Number(stat("Perte en V").replace(",", "."));
    slide(TAU, 0.5);
    const median = loss();
    slide(TAU, 0.9);
    expect(loss()).toBeLessThan(median);
  });

  test("the legend names a line per curve, with the true one on request", async () => {
    open();
    const names = () => [...screen.getByRole("region", { name: "Graphique" }).querySelectorAll(".legend b")].map((b) => b.textContent);
    expect(names()).toEqual(["droite à 90 %", "moindres carrés", "points (pleins : sous la droite en trait plein, creux : au-dessus)"]);
    await userEvent.setup().click(screen.getByText("Un autre réglage"));
    await press("Montrer la vraie droite");
    expect(names()).toContain("vraie droite");
  });

  test("the second part draws a band, and a constant width holds too much on the left and too little on the right", async () => {
    open();
    await press("Une bande qui suit le bruit");
    expect(screen.getByText(/près des 80 % visés partout/)).toBeInTheDocument();
    await press("largeur constante");
    expect(stat("Tiers de gauche")).toBe("98 %");
    expect(stat("Tiers de droite")).toBe("65 %");
    expect(screen.getByText(/^Largeur constante/)).toBeInTheDocument();
  });

  test("with 40 points the two quantile lines of the band move from one draw to the next, and the thirds miss", async () => {
    open();
    await press("Une bande qui suit le bruit");
    await press("40");
    expect(screen.getByText(/^Les deux droites suivent le bruit, mais elles bougent/)).toBeInTheDocument();
  });

  test("a new draw changes the points, and resetting brings the first ones back", async () => {
    open();
    const first = stat("Pente de la droite");
    await userEvent.setup().click(screen.getByText("Un autre réglage"));
    await press("Nouveau tirage");
    expect(stat("Pente de la droite")).not.toBe(first);
    await press("Réinitialiser");
    expect(stat("Pente de la droite")).toBe(first);
  });
});

describe("quantile regression: the challenges", () => {
  test("three low points tilt the least squares slope; the median repairs it, the 90 % line does not", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/Trois points très bas s’ajoutent aux 60 autres/)).toBeInTheDocument();
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("quantile");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("90 %");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  });

  test("a band of constant width misses at both ends; two quantiles repair it", async () => {
    open("/?moment=casser");
    await press("Une bande qui rate");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("deux quantiles");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("with 20 points the lines cross; 40 points, or a closer pair of quantiles, keep them apart", async () => {
    open("/?moment=casser");
    await press("Des droites qui se croisent");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("40");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("20");
    await press("30 %");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  });
});
