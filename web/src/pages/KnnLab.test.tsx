import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import NearestNeighbours from "./NearestNeighbours";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><NearestNeighbours /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const value = (name: string) => Number(stat(name).replace(",", ".").replace(" %", ""));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const reading = () => within(screen.getByRole("region", { name: "Résultat" }));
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
  expect(reading().getByText(/classe ce client « défaut »/)).toBeInTheDocument();
  set(X1, 0.02);
  set(X2, 0.02);
  expect(value(SHARE)).toBeLessThan(50);
  expect(reading().getByText(/classe ce client « sans défaut »/)).toBeInTheDocument();
});

test("a single neighbour answers all or nothing, and never errs on the clients it has stored", () => {
  open();
  set(K, 1);
  expect([0, 100]).toContain(value(SHARE));
  expect(stat("Erreur sur l’entraînement")).toBe("0,0 %");
  expect(reading().getByText(/Un seul voisin décide/)).toBeInTheDocument();
});

test("too few neighbours learn the noise, too many forget the shape", async () => {
  open();
  await press("Choisir k");
  set(K, 1);
  expect(reading().getByText(/k trop petit/)).toBeInTheDocument();
  const nervous = value(NEW);
  set(K, 199);
  expect(reading().getByText(/k trop grand/)).toBeInTheDocument();
  set(K, Number(stat("Choisi par validation croisée")));
  expect(reading().getByText(/Proche de ce que fait/)).toBeInTheDocument();
  expect(value(NEW)).toBeLessThan(nervous);
});

test("columns of pure chance push the neighbours away", async () => {
  open();
  await press("La malédiction de la dimension");
  const clean = value(NEW);
  expect(reading().getByText(/vraiment proches/)).toBeInTheDocument();
  const slider = screen.getByRole("slider", { name: "Combien de colonnes sans rapport ajouter ?" });
  set("Combien de colonnes sans rapport ajouter ?", Number(slider.getAttribute("max")));
  expect(reading().getByText(/presque aussi loin/)).toBeInTheDocument();
  expect(value(NEW)).toBeGreaterThan(clean * 2);
});

test("each broken neighbourhood is repaired by its own setting", async () => {
  open("/?moment=casser");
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

test("the lesson's going-further counts the five nearest neighbours by hand", async () => {
  open("/");
  const more = screen.getByText(/^L’idée en mots simples, la formule en direct/).closest("details")!;
  await userEvent.setup().click(more.querySelector("summary")!);
  const table = within(more).getByRole("table", { name: "Les cinq plus proches voisins à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => c.textContent!));
  expect(rows).toHaveLength(5);
  const defaults = rows.filter((cells) => cells[1] === "oui").length;
  expect(within(more).getByText(new RegExp(`${defaults} défauts? sur 5`))).toBeInTheDocument();
  expect(within(more).getByText(/0,993/)).toBeInTheDocument();
}, 30000);

test("the memo names its source and points to the neighbouring fiches", () => {
  open("/?moment=memo");
  expect(screen.getByText(/^Introduction to Machine Learning : la méthode sans paramètres/)).toBeInTheDocument();
  const seeAlso = screen.getByRole("heading", { name: "Voir aussi" }).closest("section")!;
  expect(within(seeAlso).getByRole("link", { name: "Validation croisée" })).toHaveAttribute("href", "/validation-croisee");
});
