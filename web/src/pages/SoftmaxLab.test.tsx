import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Multiclass from "./Multiclass";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Multiclass /></MemoryRouter>);
const stat = (name: string) => within(screen.getByRole("region", { name: "Résultat" })).getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const reading = () => within(screen.getByRole("region", { name: "Résultat" }));
const number = (text: string) => Number(text.replace(/\s/g, "").replace(",", ".").replace("−", "-").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const TOP = "Probabilité de la classe en tête";
const LOSS = "Perte moyenne à l’entraînement";
const SUM = "Somme des trois réponses";
const FIRST = "Première caractéristique du client (x₁)";
const SECOND = "Seconde caractéristique (x₂)";

test("adding the same number to every score changes nothing, doubling them sharpens the answer", async () => {
  open();
  expect(stat(TOP)).toBe("67 %");
  await press("+ 10 à chacun");
  expect(stat(TOP)).toBe("67 %");
  expect(reading().getByText(/seuls les écarts comptent/)).toBeInTheDocument();
  await press("× 2 chacun");
  expect(value(TOP)).toBeGreaterThan(80);
  expect(reading().getByText(/plus tranché/)).toBeInTheDocument();
});

test("learning starts from a third for every class and lowers the loss step by step", async () => {
  open();
  await press("Apprendre les frontières");
  const learnt = value(LOSS);
  await press("Réinitialiser");
  expect(stat(LOSS)).toBe("1,099");
  expect(stat("« défaut »")).toBe("33 %");
  expect(reading().getByText(/chaque classe reçoit un tiers/)).toBeInTheDocument();
  await press("Étape suivante");
  expect(value(LOSS)).toBeLessThan(1.099);
  expect(value(LOSS)).toBeGreaterThan(learnt);
});

test("three separate models leave a hole in the middle and fight over the bottom", async () => {
  open();
  await press("Un contre tous");
  expect(value(SUM)).toBeLessThan(90);
  expect(reading().getByText(/laissent un trou/)).toBeInTheDocument();
  set(FIRST, 0.5);
  set(SECOND, 0.2);
  expect(value(SUM)).toBeGreaterThan(110);
  expect(reading().getByText(/dépassent 100 %/)).toBeInTheDocument();
});

test("each broken model is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Par quelle température diviser les scores (T) ?", 7);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("La classe coincée au milieu");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de fois compter un client en retard ?", 8);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Répondre à tout prix");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("En dessous de quelle confiance ne pas répondre ?", 6);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the lesson's going-further redoes the reader's scores by hand", async () => {
  open("/");
  const more = screen.getByText(/^L’idée en mots simples, la formule en direct/).closest("details")!;
  await userEvent.setup().click(more.querySelector("summary")!);
  const table = within(more).getByRole("table", { name: "Le calcul à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => number(c.textContent!)));
  expect(rows).toHaveLength(4);
  const [scores, exps, shares] = [0, 1, 2].map((c) => rows.slice(0, 3).map((r) => r[c]));
  expect(scores).toEqual([2, 1, 0]);
  expect(exps[0] / rows[3][1]).toBeCloseTo(shares[0] / 100, 2);
  expect(shares[0] + shares[1] + shares[2]).toBeCloseTo(100, 0);
}, 30000);

test("the memo says it goes beyond the course, and points to logistic regression", () => {
  open("/?moment=memo");
  expect(screen.getByText(/^Au-delà des diapositives/)).toBeInTheDocument();
  const seeAlso = screen.getByRole("heading", { name: "Voir aussi" }).closest("section")!;
  expect(within(seeAlso).getByRole("link", { name: "Régression logistique" })).toHaveAttribute("href", "/regression-logistique");
});
