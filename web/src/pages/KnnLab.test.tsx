import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import NearestNeighbours from "./NearestNeighbours";

const open = () => render(<MemoryRouter><NearestNeighbours /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const value = (name: string) => Number(stat(name).replace(",", ".").replace(" %", ""));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const K = "Combien de voisins consulter (k) ?";
const X1 = "Première caractéristique du nouveau client (x₁)";
const X2 = "Seconde caractéristique (x₂)";
const SHARE = "Probabilité de défaut estimée";
const NEW = "Erreur sur de nouveaux clients";

test("the neighbours of the new client vote, wherever it is moved", () => {
  open();
  set(X1, 0.5);
  set(X2, 0.5);
  expect(value(SHARE)).toBeGreaterThan(50);
  expect(screen.getByText(/classe ce client « défaut »/)).toBeInTheDocument();
  set(X1, 0.02);
  set(X2, 0.02);
  expect(value(SHARE)).toBeLessThan(50);
  expect(screen.getByText(/classe ce client « sans défaut »/)).toBeInTheDocument();
});

test("a single neighbour answers all or nothing, and never errs on the clients it has stored", () => {
  open();
  set(K, 1);
  expect([0, 100]).toContain(value(SHARE));
  expect(stat("Erreur sur l’entraînement")).toBe("0,0 %");
  expect(screen.getByText(/Un seul voisin décide/)).toBeInTheDocument();
});

test("too few neighbours learn the noise, too many forget the shape", async () => {
  open();
  await press("Choisir k");
  set(K, 1);
  expect(screen.getByText(/k trop petit/)).toBeInTheDocument();
  const nervous = value(NEW);
  set(K, 199);
  expect(screen.getByText(/k trop grand/)).toBeInTheDocument();
  set(K, Number(stat("Choisi par validation croisée")));
  expect(screen.getByText(/Proche de ce que fait/)).toBeInTheDocument();
  expect(value(NEW)).toBeLessThan(nervous);
});

test("columns of pure chance push the neighbours away", async () => {
  open();
  await press("La malédiction de la dimension");
  const clean = value(NEW);
  expect(screen.getByText(/vraiment proches/)).toBeInTheDocument();
  const slider = screen.getByRole("slider", { name: "Combien de colonnes sans rapport ajouter ?" });
  set("Combien de colonnes sans rapport ajouter ?", Number(slider.getAttribute("max")));
  expect(screen.getByText(/presque aussi loin/)).toBeInTheDocument();
  expect(value(NEW)).toBeGreaterThan(clean * 2);
});

test("each broken neighbourhood is repaired by its own setting", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(K, 15);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des unités qui écrasent");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("standardisées");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Mélanger le temps");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("les derniers");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the course sheet counts the five nearest neighbours by hand", async () => {
  open();
  set(X1, 0.5);
  set(X2, 0.5);
  await tab("Cours");
  const table = screen.getByRole("table", { name: "Les cinq plus proches voisins à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => c.textContent!));
  expect(rows).toHaveLength(5);
  const defaults = rows.filter((cells) => cells[1] === "oui").length;
  expect(screen.getByText(new RegExp(`${defaults} défauts? sur 5`))).toBeInTheDocument();
  expect(screen.getByText(/0,993/)).toBeInTheDocument();
});
