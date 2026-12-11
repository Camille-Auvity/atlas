import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import KernelSvm from "./KernelSvm";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><KernelSvm /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const number = (text: string) => Number(text.replace(/\s*%$/, "").replace(/ sur .*$/, "").replace(",", "."));
const result = () => within(screen.getByRole("region", { name: "Résultat" }));
const NEW = "Erreur sur de nouveaux points";
const REACH = "Quelle portée (γ) ?";
const PRICE = "Quel prix d’une intrusion (C) ?";

describe("kernel SVM: the workshop", () => {
  test("it opens on a Gaussian kernel on the crossed corners: nearly no error, a few support vectors", () => {
    open();
    expect(number(stat(NEW))).toBeLessThan(3);
    expect(number(stat("Avec une droite"))).toBeGreaterThan(20);
    expect(number(stat("Vecteurs de support"))).toBeLessThan(40);
    expect(result().getByText(/Le noyau gaussien suit la forme/)).toBeInTheDocument();
  });

  test("a linear kernel on the crossed corners fails, and nearly every point becomes a support vector", async () => {
    open();
    await press("linéaire");
    expect(number(stat(NEW))).toBeGreaterThan(20);
    expect(number(stat("Vecteurs de support"))).toBeGreaterThan(84);
    expect(screen.queryByRole("slider", { name: REACH })).not.toBeInTheDocument();
    expect(result().getByText(/presque tous les points sont des vecteurs de support/)).toBeInTheDocument();
  });

  test("a polynomial kernel writes the crossed corners too, a straight one does not read the ring", async () => {
    open();
    await press("polynomial, degré 2");
    expect(number(stat(NEW))).toBeLessThan(5);
    expect(result().getByText(/Ce noyau sait écrire la forme/)).toBeInTheDocument();
    await press("Disque et anneau");
    await press("linéaire");
    expect(number(stat(NEW))).toBeGreaterThan(20);
  });

  test("the similarity of two points 0.2 apart is the same everywhere for the Gaussian kernel, not for the linear one", async () => {
    open();
    await press("La ressemblance");
    expect(stat("Ressemblance près du coin")).toBe(stat("Ressemblance loin du coin"));
    expect(result().getByText(/ne dépend que de la distance/)).toBeInTheDocument();
    expect(stat("Colonnes du noyau")).toBe("une infinité");
    await press("linéaire");
    expect(number(stat("Ressemblance loin du coin"))).toBeGreaterThan(number(stat("Ressemblance près du coin")));
    expect(stat("Colonnes du noyau")).toBe("2");
    await press("polynomial, degré 5");
    expect(stat("Colonnes du noyau")).toBe("21");
    expect(result().getByText(/dépend aussi de l’endroit/)).toBeInTheDocument();
  });

  test("the pair that validation keeps is not the best on new points, and says so", async () => {
    open();
    await press("C et γ");
    expect(number(stat("Erreur de validation"))).toBeLessThan(10);
    expect(result().getByText(/Loin du meilleur|Proche du meilleur/)).toBeInTheDocument();
    slide(PRICE, 0);
    slide(REACH, 6);
    expect(stat("Erreur de validation")).toBe("0 %");
    expect(result().getByText(/Le couple que la validation retient/)).toBeInTheDocument();
    expect(stat("Couple retenu par la validation")).toBe("C = 0,1, γ = 100");
    expect(number(stat("Sur de nouveaux points"))).toBeGreaterThanOrEqual(number(stat("Meilleur couple, sur de nouveaux points")));
  });

  test("a click on a cell of the grid picks its pair", async () => {
    open();
    await press("C et γ");
    await press("C = 0,1, γ = 0,1 : 15 % d’erreur de validation");
    expect(stat("Erreur de validation")).toBe("15 %");
    expect(result().getByText(/Loin du meilleur de la grille/)).toBeInTheDocument();
  });
});

describe("kernel SVM: the challenges", () => {
  test("each broken machine is repaired by its own setting", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("polynomial, degré 2");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

    await press("Un noyau trop large");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    slide(REACH, 2);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

    await press("Une colonne en grandes unités");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("à la même échelle");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the memo points to the support vector machine and to scaling", () => {
    open("/?moment=memo");
    const seeAlso = screen.getByRole("heading", { name: "Voir aussi" }).closest("section")!;
    expect(within(seeAlso).getByRole("link", { name: "Vecteurs de support (SVM)" })).toHaveAttribute("href", "/svm");
    expect(within(seeAlso).getByRole("link", { name: "Mise à l’échelle des variables" })).toHaveAttribute("href", "/mise-a-l-echelle");
  });
});
