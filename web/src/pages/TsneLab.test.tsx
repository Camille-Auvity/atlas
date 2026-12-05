import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Tsne from "./Tsne";

const open = () => render(<MemoryRouter><Tsne /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace("−", "-").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const WIDTH = "Largeur de sa cloche (σ)";
const KL = "Écart restant (KL)";
const KEPT = "Voisins gardés par t-SNE";

test("a lonely point gets a wider bell than one in a dense place, and a higher perplexity widens it", () => {
  open();
  const dense = value(WIDTH);
  set("Quel point regarder ?", 55);
  const lonely = value(WIDTH);
  expect(lonely).toBeGreaterThan(2 * dense);
  expect(screen.getByText(/Zone vide/)).toBeInTheDocument();
  set("Combien de voisins un point doit-il écouter (perplexité) ?", 25);
  expect(value(WIDTH)).toBeGreaterThan(lonely);
});

test("the circle around the point reaches two widths of its bell, and says so", () => {
  open();
  const circle = screen.getByRole("img", { name: /selon le poids/ }).querySelector("circle[stroke-dasharray]")!;
  // The unit square is 370 units wide.
  expect(Math.abs(Number(circle.getAttribute("r")) - 2 * value(WIDTH) * 370)).toBeLessThan(0.5);
  expect(screen.getByText(/deux largeurs de sa cloche/)).toBeInTheDocument();
});

test("the map unfolds iteration by iteration", async () => {
  open();
  await press("La carte se déplie");
  expect(stat("Itération")).toBe("500");
  const end = value(KL);
  await press("Réinitialiser");
  expect(stat("Itération")).toBe("0");
  expect(value(KL)).toBeGreaterThan(5 * end);
  await press("Étape suivante");
  expect(stat("Itération")).toBe("10");
});

test("face to face with the PCA, t-SNE keeps more neighbours, and the order of the groups is told when there is one", async () => {
  open();
  await press("Face à la PCA");
  expect(value(KEPT)).toBeGreaterThan(value("Gardés par la PCA") + 10);
  expect(value("Ordre des groupes, PCA")).toBeGreaterThan(0.5);
  // Two charts rather than one, so that each keeps its size when they are stacked on a phone.
  expect(screen.getAllByRole("img", { name: /Les mêmes observations/ }).map((svg) => svg.querySelector("text")!.textContent)).toEqual(["t-SNE", "PCA, deux premières composantes"]);
  await press("Boule creuse");
  expect(value(KEPT)).toBeGreaterThan(value("Gardés par la PCA"));
  expect(screen.queryByText("Ordre des groupes, PCA", { selector: "dt" })).not.toBeInTheDocument();
});

test("each broken map is repaired by its own setting", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quelle perplexité demander ?", 20);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Arrêtée trop tôt");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien d’itérations laisser tourner ?", 300);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("L’ordre perdu");
  set("Quel tirage de départ ?", 6);
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quelle perplexité demander ?", 30);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the course sheet weighs three neighbours by hand, and says it goes beyond the course", async () => {
  open();
  await tab("Cours");
  const table = screen.getByRole("table", { name: "Le calcul à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => c.textContent));
  expect(rows).toEqual([["1", "80,6 %", "62,5 %"], ["2", "18,0 %", "25,0 %"], ["3", "1,5 %", "12,5 %"]]);
  expect(screen.getByText(/perplexité de 1,72/)).toBeInTheDocument();
  expect(screen.getByText(/Au-delà des diapositives/)).toBeInTheDocument();
});
