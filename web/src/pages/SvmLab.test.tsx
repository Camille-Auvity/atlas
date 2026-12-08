import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import SupportVectors from "./SupportVectors";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><SupportVectors /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(",", ".").replace("−", "-").replace(/ (%|sur .*)$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const reading = () => within(screen.getByRole("region", { name: "Résultat" }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const WIDTH = "Largeur de la marge";
const FIRST = "Première caractéristique de votre client (x₁)";
const SECOND = "Seconde caractéristique (x₂)";
const PRICE = "Quel prix faire payer une intrusion (C) ?";
const REACH = "Jusqu’où porte la ressemblance (γ) ?";
const MISSED = "Nouveaux clients mal classés";

test("a client far from the strip leaves it alone; closer it narrows it, across it breaks it", async () => {
  open();
  expect(value(WIDTH)).toBe(value("Sans votre client"));
  expect(reading().getByText(/ne bouge pas/)).toBeInTheDocument();
  set(FIRST, 0.53);
  set(SECOND, 0.53);
  expect(value(WIDTH)).toBeLessThan(value("Sans votre client"));
  expect(reading().getByText(/devient un vecteur de support/)).toBeInTheDocument();
  await press("Non");
  set(FIRST, 0.85);
  set(SECOND, 0.85);
  expect(reading().getByText(/chez l’autre classe/)).toBeInTheDocument();
});

test("a cheap intrusion widens the strip and leans on more clients", async () => {
  open();
  await press("La souplesse (C)");
  set(PRICE, 0);
  const wide = [value("Largeur de la marge"), value("Vecteurs de support")];
  expect(reading().getByText(/Marge large/)).toBeInTheDocument();
  set(PRICE, 6);
  expect(value("Largeur de la marge")).toBeLessThan(wide[0]);
  expect(value("Vecteurs de support")).toBeLessThan(wide[1]);
  expect(reading().getByText(/Marge étroite/)).toBeInTheDocument();
});

test("a straight line gives up on the disk, a kernel finds it, too narrow a kernel learns it by heart", async () => {
  open();
  await press("L’astuce du noyau");
  const straight = value(MISSED);
  expect(reading().getByText(/Aucune droite/)).toBeInTheDocument();
  await press("Gaussien");
  expect(value(MISSED)).toBeLessThan(straight - 15);
  expect(value(MISSED)).toBeLessThan(value("Bayes naïf"));
  set(REACH, 8);
  expect(reading().getByText(/suit chaque client/)).toBeInTheDocument();
  await press("Polynôme");
  expect(screen.queryByRole("slider", { name: REACH })).not.toBeInTheDocument();
  expect(value(MISSED)).toBeLessThan(straight - 15);
});

test("each broken machine is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(PRICE, 4);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Une île par client");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(REACH, 3);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Les défauts ignorés");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de fois plus cher un défaut qui s’introduit ?", 6);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the lesson's going-further redoes the score of the reader's client by hand", async () => {
  open("/");
  const more = screen.getByText(/^L’idée en mots simples, les formules en direct/).closest("details")!;
  await userEvent.setup().click(more.querySelector("summary")!);
  const table = within(more).getByRole("table", { name: "Le score à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => c.textContent!));
  const part = rows.map((cells) => number(cells[cells.length - 1]));
  // The two columns, the constant, and their sum.
  expect(part).toHaveLength(4);
  expect(part[0] + part[1] + part[2]).toBeCloseTo(part[3], 1);
}, 30000);

test("the memo says it goes beyond the course, and points to nearest neighbours", () => {
  open("/?moment=memo");
  expect(screen.getByText(/^Au-delà des diapositives/)).toBeInTheDocument();
  const seeAlso = screen.getByRole("heading", { name: "Voir aussi" }).closest("section")!;
  expect(within(seeAlso).getByRole("link", { name: "k plus proches voisins" })).toHaveAttribute("href", "/k-plus-proches-voisins");
});
