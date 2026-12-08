import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Perceptron from "./Perceptron";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Perceptron /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace("−", "-").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const WRONG = "Observations mal classées";
const MADE = "Corrections avant de ne plus se tromper";
const NOW = "Erreurs de la droite du moment";

test("the line is corrected one mistake at a time, until none is left", async () => {
  open();
  expect(stat("Corrections faites")).toBe("1");
  await press("Réinitialiser");
  expect(stat("Corrections faites")).toBe("0");
  expect(value(WRONG)).toBe(40);
  await press("Étape suivante");
  expect(value(WRONG)).toBeLessThan(40);
  for (let i = 0; i < 11; i++) await press("Étape suivante");
  expect(stat("Corrections faites")).toBe("12");
  expect(value(WRONG)).toBe(0);
  set("Quel ordre de visite ?", 7);
  expect(stat("Corrections faites")).toBe("1");
});

test("the two sides are shaded as one layer, so that its cells show no seams", () => {
  open();
  const cells = [...screen.getByRole("img", { name: /droite après la correction/ }).querySelectorAll("rect[data-side]")];
  expect(cells.length).toBeGreaterThan(1000);
  expect(cells.every((c) => !c.hasAttribute("opacity"))).toBe(true);
  expect(cells[0].parentElement!.getAttribute("opacity")).not.toBeNull();
});

test("a narrower corridor asks for more corrections, always under the ceiling", async () => {
  open();
  await press("La largeur du couloir");
  const usual = value(MADE);
  set("Quelle largeur laisser entre les classes ?", 0.05);
  expect(value(MADE)).toBeGreaterThan(usual);
  expect(value(MADE)).toBeLessThanOrEqual(value("Plafond de Novikoff"));
});

test("on mingled classes the line of the moment is set beside the one kept in the pocket", async () => {
  open();
  await press("Quand les classes se mêlent");
  expect(value(NOW)).toBeGreaterThan(value("La meilleure, gardée en poche"));
  set("Après combien de passages s’arrêter ?", 12);
  expect(value(NOW)).toBe(value("La meilleure, gardée en poche"));
  expect(screen.getByRole("img", { name: /Erreurs après chaque passage/ })).toBeInTheDocument();
});

test("each broken perceptron is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("La meilleure, en poche");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Le ou exclusif");
  await press("x₁²");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("x₁ · x₂");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Au ras des points");
  set("Quelle marge exiger avant de laisser un point ?", 1);
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quelle marge exiger avant de laisser un point ?", 3);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("going further corrects three observations by hand", async () => {
  open("/");
  await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
  const table = screen.getByRole("table", { name: "Le calcul à la main" });
  // Four short columns: a fifth one would not fit a phone.
  expect(within(table).getAllByRole("columnheader")).toHaveLength(4);
  const rows = within(table).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));
  expect(rows).toEqual([
    ["(2 ; 1)", "+1", "0", "2 ; 1 ; 1"],
    ["(−1 ; 1)", "−1", "0", "3 ; 0 ; 0"],
    ["(1 ; −2)", "−1", "3", "2 ; 2 ; −1"],
  ]);
  expect(screen.getByText(/à chaque visite, le score multiplié par la classe vaut 0 ou moins/)).toBeInTheDocument();
});

test("the memo says it goes beyond the course, and points to the neighbouring fiches", () => {
  open("/?moment=memo");
  expect(screen.getByText(/^Au-delà des diapositives/)).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: /Réseau de neurones/ }).map((a) => a.getAttribute("href"))).toContain("/reseau-de-neurones");
});
