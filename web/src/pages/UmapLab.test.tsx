import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Umap from "./Umap";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Umap /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace("−", "-").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const PIECES = "Morceaux du graphe";
const LINKS = "Liens du graphe";
const REACH = "Distance à son plus proche voisin (ρ)";
const KEPT = "Voisins gardés (sur 10)";
const DUEL = "Voisins gardés par UMAP";
const ORDER = "Ordre des groupes, UMAP";

test("the graph holds together or falls apart with the number of neighbours, and every link is drawn", () => {
  open();
  expect(value(PIECES)).toBe(1);
  const links = value(LINKS);
  const lines = () => screen.getByRole("img", { name: /Le graphe des voisins/ }).querySelectorAll("line").length;
  expect(lines()).toBe(links);
  set("Combien de voisins compter pour chaque point ?", 3);
  expect(value(PIECES)).toBeGreaterThan(1);
  expect(value(LINKS)).toBeLessThan(links);
  expect(lines()).toBe(value(LINKS));
});

test("a lonely point is farther from its closest neighbour than one in a dense place", () => {
  open();
  const dense = value(REACH);
  set("Quel point regarder ?", 56);
  expect(value(REACH)).toBeGreaterThan(2 * dense);
});

test("the map settles iteration by iteration", async () => {
  open();
  await press("La carte se dispose");
  expect(stat("Itération")).toBe("300");
  const end = value(KEPT);
  await press("Réinitialiser");
  expect(stat("Itération")).toBe("0");
  expect(value(KEPT)).toBeLessThan(end - 15);
  await press("Étape suivante");
  expect(stat("Itération")).toBe("10");
});

test("beside t-SNE, the neighbours kept are told for both maps, and the order of the groups when there is one", async () => {
  open();
  await press("Face à t-SNE");
  expect(value("Gardés par t-SNE")).toBeGreaterThan(value(DUEL));
  expect(screen.getAllByRole("img", { name: /Les mêmes observations/ }).map((svg) => svg.querySelector("text")!.textContent)).toEqual(["UMAP", "t-SNE, perplexité 30"]);
  await press("Groupes alignés");
  expect(value(ORDER)).toBeLessThan(0.5);
  expect(screen.getAllByText(/Un seul tirage par réglage/).length).toBeGreaterThan(0);
  set("Combien de voisins relier face à t-SNE ?", 80);
  expect(value(ORDER)).toBeGreaterThan(0.85);
  await press("Boule creuse");
  expect(screen.queryByText(ORDER, { selector: "dt" })).not.toBeInTheDocument();
});

test("each broken map is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de voisins relier à chaque point ?", 10);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des paquets tassés");
  set("Quelle distance minimale demander ?", 0.2);
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quelle distance minimale demander ?", 0.6);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des groupes mal rangés");
  expect(value("Tirage le plus bas")).toBeLessThanOrEqual(value("Ordre entre les groupes"));
  expect(value("Tirage le plus haut")).toBeGreaterThanOrEqual(value("Ordre entre les groupes"));
  // A group drawn as a tiny clump carries its number beside it, not over it.
  const circles = [...screen.getByRole("img", { name: "La carte obtenue avec ces réglages" }).querySelectorAll("circle")];
  const centre = (c: Element) => [Number(c.getAttribute("cx")), Number(c.getAttribute("cy"))];
  const badges = circles.filter((c) => c.getAttribute("r") === "10");
  expect(badges).toHaveLength(5);
  for (const badge of badges) {
    for (const dot of circles.filter((c) => c.getAttribute("r") === "3.6")) {
      expect(Math.hypot(centre(badge)[0] - centre(dot)[0], centre(badge)[1] - centre(dot)[1])).toBeGreaterThan(10);
    }
  }
  set("Combien de voisins relier à chaque point ?", 40);
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de voisins relier à chaque point ?", 100);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
}, 30_000);

test("the going-further sheet weighs three neighbours by hand, joins two of them, and the memo says it goes beyond the course", async () => {
  open("/");
  await userEvent.click(screen.getByText("L’idée en mots simples, la formule en direct et le calcul à la main"));
  const table = screen.getByRole("table", { name: "Le calcul à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => c.textContent));
  expect(rows).toEqual([["1", "0", "100 %"], ["2", "1", "61,8 %"], ["3", "2", "38,2 %"]]);
  expect(screen.getByText(/σ = 2,08/, { selector: "p" })).toBeInTheDocument();
  expect(screen.getByText(/vaut 73,3 %/)).toBeInTheDocument();
  cleanup();
  open("/?moment=memo");
  expect(screen.getByText(/Au-delà des diapositives/)).toBeInTheDocument();
});

const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });
const quizOf = (re: RegExp) => screen.getByText(re).closest(".quiz") as HTMLElement;

test("the lesson opens on five steps and a sixth that leads to the workshop", () => {
  open("/");
  expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
    "Le graphe des voisins", "La carte se dispose", "Face à t-SNE", "Ce que la carte ne garde pas", "Et si on casse les réglages ?",
  ]);
});

test("with three neighbours the graph falls into four pieces, from 157 links to 78", async () => {
  open("/");
  const quiz = quizOf(/^Avec seulement 3 voisins par point au lieu de 5/);
  await userEvent.click(within(quiz).getByRole("button", { name: "en plus de deux morceaux" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Avec 5 voisins, 1 morceau et 157 liens ; avec 3, 4 morceaux et 78 liens/);
  expect(reading(/^Le graphe tombe en 4 morceaux/)).toBeInTheDocument();
});

test("the map settles from 28 % of the neighbours kept to 60 %, and the sentence to keep waits for the answer", async () => {
  open("/");
  expect(screen.queryByText(/la carte cherche des positions où les points liés se retrouvent proches ;/)).not.toBeInTheDocument();
  const quiz = quizOf(/^Une fois la carte posée \(300 itérations\)/);
  await userEvent.click(within(quiz).getByRole("button", { name: "plus de la moitié, pas tous" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Au départ, 28 % ; au bout de 300 itérations, 60 %\./);
  expect(reading(/^La carte a fini de bouger/)).toBeInTheDocument();
  expect(screen.getByText(/la carte cherche des positions où les points liés se retrouvent proches ;/)).toBeInTheDocument();
});

test("on ten groups t-SNE keeps more neighbours than UMAP, 82 % against 67 %", async () => {
  open("/");
  const quiz = quizOf(/^Dix groupes décrits par dix variables, 20 voisins pour UMAP/);
  await userEvent.click(within(quiz).getByRole("button", { name: "t-SNE" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. UMAP garde 67 % des voisins, t-SNE 82 %/);
});

test("on lined-up groups, 20 neighbours lose the order of the distances and 80 recover it", async () => {
  open("/");
  const quiz = quizOf(/^Avec 20 voisins, l’ordre des distances entre ces groupes alignés/);
  await userEvent.click(within(quiz).getByRole("button", { name: "presque perdu" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. L’ordre des distances vaut 0,47 avec 20 voisins, et 0,98 avec 80/);
  expect(reading(/^UMAP a perdu l’ordre de la chaîne/)).toBeInTheDocument();
});
