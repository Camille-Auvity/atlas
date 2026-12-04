import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Hierarchy from "./Hierarchy";

const open = () => render(<MemoryRouter><Hierarchy /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const LEFT = "Groupes restants";
const RIGHT = "Points dans le bon groupe";
const GROUPS = "Nombre de groupes";
const HEIGHT = "À quelle distance couper l’arbre ?";

test("every point starts alone, and each step merges the two closest groups", async () => {
  open();
  await press("Réinitialiser");
  expect(stat(LEFT)).toBe("14");
  expect(screen.getByText(/son propre groupe/)).toBeInTheDocument();
  await press("Étape suivante");
  expect(stat(LEFT)).toBe("13");
  for (let i = 0; i < 10; i++) await press("Étape suivante");
  expect(stat(LEFT)).toBe("3");
  expect(screen.getByText(/bien plus cher/)).toBeInTheDocument();
});

test("long groups are found by the single linkage and cut apart by the average one", async () => {
  open();
  await press("Choisir le lien");
  expect(value(RIGHT)).toBeLessThan(70);
  await press("Simple");
  expect(stat(RIGHT)).toBe("100 %");
  expect(screen.getByText(/retrouve la forme/)).toBeInTheDocument();
  await press("Inégaux");
  await press("Ward");
  expect(value(RIGHT)).toBeLessThan(80);
});

test("cutting the tree of the stocks at the right height gives back the four sectors", async () => {
  open();
  await press("L’arbre des secteurs");
  expect(stat(GROUPS)).toBe("10");
  set(HEIGHT, 1);
  expect(stat(GROUPS)).toBe("4");
  expect(screen.getByText(/quatre secteurs/)).toBeInTheDocument();
  set(HEIGHT, 1.2);
  expect(stat(GROUPS)).toBe("1");
});

test("each broken tree is repaired by its own setting", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Moyen");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des secteurs sur trois mois");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de jours de rendements observer ?", 4);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Les points isolés");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("En combien de groupes couper l’arbre ?", 5);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the course sheet merges four values by hand under each linkage, and says it goes beyond the course", async () => {
  open();
  await tab("Cours");
  const table = screen.getByRole("table", { name: "Le calcul à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => number(c.textContent!)));
  expect(rows).toEqual([[2, 3, 4.5], [2, 4.5, 9.5], [2, 4, 7.17], [2, 4.5, 8.84]]);
  expect(screen.getByText(/Au-delà des diapositives/)).toBeInTheDocument();
});
