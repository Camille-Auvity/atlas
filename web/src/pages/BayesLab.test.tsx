import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import NaiveBayes from "./NaiveBayes";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><NaiveBayes /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(",", ".").replace("−", "-").replace(/ (%|points)$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const reading = () => within(screen.getByRole("region", { name: "Résultat" }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const BAD = "Probabilité de mauvaise nouvelle";
const ALPHA = "Combien de comptages ajouter à chaque mot (α) ?";
const SHARE = "Probabilité de défaut estimée";
const GAP = "Écart annoncé / observé";

test("each word of the headline pushes the probability one way, and without words only the prior is left", async () => {
  open();
  const mixed = value(BAD);
  await press("contrat");
  expect(value(BAD)).toBeGreaterThan(mixed);
  await press("perte");
  await press("dette");
  expect(stat(BAD)).toBe("40 %");
  expect(reading().getByText(/que l’a priori/)).toBeInTheDocument();
});

test("without smoothing, one word never seen in a class settles everything", async () => {
  open();
  await press("record");
  set(ALPHA, 0);
  expect(stat(BAD)).toBe("0 %");
  expect(reading().getByText(/Un comptage nul/)).toBeInTheDocument();
});

test("two bell curves per column say how likely the new client is in each class", async () => {
  open();
  await press("Deux mesures");
  set("Première caractéristique du nouveau client (x₁)", 0.52);
  set("Seconde caractéristique (x₂)", 0.47);
  expect(value(SHARE)).toBeGreaterThan(50);
  set("Première caractéristique du nouveau client (x₁)", 0.02);
  expect(value(SHARE)).toBeLessThan(50);
  expect(screen.getByRole("img", { name: /Les deux cloches de x₁/ })).toBeInTheDocument();
  expect(value("Avec les 15 plus proches voisins")).toBeLessThan(value("Erreur sur de nouveaux clients"));
});

test("repeating one clue makes the announced probabilities drift from what happens", async () => {
  open();
  await press("Le prix de la naïveté");
  set("Combien de ratios donner au modèle ?", 1);
  expect(reading().getByText(/tiennent parole/)).toBeInTheDocument();
  const honest = value(GAP);
  set("Combien de ratios donner au modèle ?", 12);
  expect(reading().getByText(/quasi-certitudes/)).toBeInTheDocument();
  expect(value(GAP)).toBeGreaterThan(honest * 3);
});

test("each broken classifier is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(ALPHA, 1);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Douze fois le même indice");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de ratios garder ?", 1);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des classes rééquilibrées");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quelle part de défauts annoncer au modèle (a priori) ?", 0.05);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the lesson's going-further redoes the headline by hand", async () => {
  open("/");
  const more = screen.getByText(/^L’idée en mots simples, les formules en direct/).closest("details")!;
  await userEvent.setup().click(more.querySelector("summary")!);
  const table = within(more).getByRole("table", { name: "Le titre à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => number(c.textContent!)));
  // The prior, three words, and their product in each class.
  expect(rows).toHaveLength(5);
  // Small products are written out in full, not in powers of ten.
  expect(table.textContent).not.toMatch(/\de-/);
  const [bad, good] = rows[4];
  // The opening headline gets 64 % bad news, as the first step says.
  expect(Math.abs((100 * bad) / (bad + good) - 64)).toBeLessThan(1);
}, 30000);

test("the memo says it goes beyond the course, and points to regime detection", () => {
  open("/?moment=memo");
  expect(screen.getByText(/^Au-delà des diapositives/)).toBeInTheDocument();
  const seeAlso = screen.getByRole("heading", { name: "Voir aussi" }).closest("section")!;
  expect(within(seeAlso).getByRole("link", { name: "Détection de régimes" })).toHaveAttribute("href", "/detection-de-regimes");
});
