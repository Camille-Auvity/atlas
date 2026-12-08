import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Tsne from "./Tsne";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Tsne /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace("−", "-").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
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
  expect(screen.getAllByText(/deux largeurs de sa cloche/).length).toBeGreaterThan(0);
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
  open("/?moment=casser");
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

test("the going-further sheet weighs three neighbours by hand, and says it goes beyond the course", async () => {
  open("/");
  await userEvent.click(screen.getByText("L’idée en mots simples, la formule en direct et le calcul à la main"));
  const table = screen.getByRole("table", { name: "Le calcul à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => c.textContent));
  expect(rows).toEqual([["1", "80,6 %", "62,5 %"], ["2", "18,0 %", "25,0 %"], ["3", "1,5 %", "12,5 %"]]);
  expect(screen.getByText(/perplexité de 1,72/)).toBeInTheDocument();
  open("/?moment=memo");
  expect(screen.getByText(/Au-delà des diapositives/)).toBeInTheDocument();
});

const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });
const quizOf = (re: RegExp) => screen.getByText(re).closest(".quiz") as HTMLElement;

test("the lesson opens on five steps and a sixth that leads to the workshop", () => {
  open("/");
  expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
    "Qui est voisin de qui", "Une carte qui se déplie", "Face à la PCA", "Ce que la carte ne dit pas", "Et si on casse les réglages ?",
  ]);
  expect(document.querySelector("svg")).not.toBeNull();
});

test("a higher perplexity widens the bell of the first point, from 0,017 to 0,116", async () => {
  open("/");
  const quiz = quizOf(/^On passe la perplexité de 8 à 30/);
  await userEvent.click(within(quiz).getByRole("button", { name: "plus large" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Sa largeur σ passe de 0,017 à 0,116 : .* 8 puis 26 voisins font 90 % du poids\./);
});

test("the map unfolds from 6 % of the neighbours kept to 69 %, where chance gives 7 %", async () => {
  open("/");
  expect(screen.queryByText(/la carte part au hasard ; chaque point est attiré/)).not.toBeInTheDocument();
  const quiz = quizOf(/^Une fois la carte dépliée \(500 itérations\)/);
  await userEvent.click(within(quiz).getByRole("button", { name: "plus de la moitié, pas tous" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Au départ, 6 % : le hasard donne 7 %\. Au bout de 500 itérations, 69 %\./);
  expect(reading(/^La carte a fini de bouger\. Écart restant/)).toBeInTheDocument();
  expect(screen.getByText(/la carte part au hasard ; chaque point est attiré/)).toBeInTheDocument();
});

test("face to face with the PCA on ten groups, t-SNE keeps 82 % of the neighbours and the PCA 54 %", async () => {
  open("/");
  const quiz = quizOf(/^Dix groupes décrits par dix variables, perplexité 30/);
  await userEvent.click(within(quiz).getByRole("button", { name: "t-SNE" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. t-SNE garde 82 % des voisins, la PCA 54 %/);
});

test("on five groups in a line, a perplexity of 5 loses the order of their distances", async () => {
  open("/");
  const quiz = quizOf(/^Avec une perplexité de 5 \(tirage 3\)/);
  await userEvent.click(within(quiz).getByRole("button", { name: "presque perdu" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. L’ordre des distances tombe à \d,\d\d \(1 serait parfait, 0 le hasard\), alors qu’avec une perplexité de 30 il vaut 1,00/);
  expect(reading(/^Ordre entre les groupes : \d,\d\d, voisins gardés/)).toBeInTheDocument();
});
