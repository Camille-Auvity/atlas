import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Hierarchy from "./Hierarchy";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Hierarchy /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const LEFT = "Groupes restants";
const RIGHT = "Points dans le bon groupe";
const GROUPS = "Nombre de groupes";
const HEIGHT = "À quelle distance couper l’arbre ?";

test("every point starts alone, and each step merges the two closest groups", async () => {
  open();
  await press("Réinitialiser");
  expect(stat(LEFT)).toBe("14");
  expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/son propre groupe/)).toBeInTheDocument();
  await press("Étape suivante");
  expect(stat(LEFT)).toBe("13");
  for (let i = 0; i < 10; i++) await press("Étape suivante");
  expect(stat(LEFT)).toBe("3");
  expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/bien plus cher/)).toBeInTheDocument();
});

test("long groups are found by the single linkage and cut apart by the average one", async () => {
  open();
  await press("Choisir le lien");
  expect(value(RIGHT)).toBeLessThan(70);
  await press("Simple");
  expect(stat(RIGHT)).toBe("100 %");
  expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/retrouve la forme/)).toBeInTheDocument();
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
  expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/quatre secteurs/)).toBeInTheDocument();
  set(HEIGHT, 1.2);
  expect(stat(GROUPS)).toBe("1");
});

test("each broken tree is repaired by its own setting", async () => {
  open("/?moment=casser");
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

test("going further merges four values by hand under each linkage", async () => {
  open("/");
  await userEvent.setup().click(screen.getByText("L’idée en mots simples, la formule en direct, le calcul à la main et les pièges"));
  const table = screen.getByRole("table", { name: "Le calcul à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => number(c.textContent!)));
  expect(rows).toEqual([[2, 3, 4.5], [2, 4.5, 9.5], [2, 4, 7.17], [2, 4.5, 8.84]]);
});

test("the memo says it goes beyond the course and points to its neighbours", () => {
  open("/?moment=memo");
  expect(screen.getByText(/Au-delà des diapositives/)).toBeInTheDocument();
  const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
  expect(hrefs).toEqual(expect.arrayContaining(["/k-means", "/dbscan", "/melanges-gaussiens", "/detection-de-regimes"]));
});

const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });
const quizOf = (re: RegExp) => screen.getByText(re).closest(".quiz") as HTMLElement;

test("the lesson opens on four steps and a fifth that leads to the workshop", () => {
  open("/");
  expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
    "Réunir les deux plus proches", "Le lien décide de la forme", "Couper l’arbre", "Un arbre se dessine toujours", "Et si on casse les réglages ?",
  ]);
  cleanup();
});

test("the merge that costs the most comes with three groups left, 3,4 times the previous one", async () => {
  open("/");
  const quiz = quizOf(/^Parmi ces nombres de groupes restants/);
  await userEvent.setup().click(within(quiz).getByRole("button", { name: "3 groupes" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Avec 3 groupes restants, la fusion suivante est à 0,53, contre 0,16 pour la précédente : 3,4 fois plus/);
  expect(reading(/^La prochaine fusion coûte bien plus cher/)).toBeInTheDocument();
});

test("on elongated clouds only the single linkage finds the bands, the others stay near 65 %", async () => {
  open("/");
  const quiz = quizOf(/^Sur deux nuages allongés, quel lien retrouve la forme des groupes/);
  await userEvent.setup().click(within(quiz).getByRole("button", { name: "simple" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. simple 100 %, complet 64 %, moyen 66 %, Ward 66 % des points dans le bon groupe/);
  expect(reading(/^Ce lien retrouve la forme des groupes/)).toBeInTheDocument();
});

test("cut at 1,0 the tree of the stocks gives exactly the four sectors, and the sentence to keep waits for the answer", async () => {
  open("/");
  expect(screen.queryByText(/le nombre de groupes se choisit après coup, en coupant l’arbre à la hauteur voulue/)).not.toBeInTheDocument();
  const quiz = quizOf(/^À laquelle de ces distances de coupe retrouve-t-on exactement les quatre secteurs/);
  await userEvent.setup().click(within(quiz).getByRole("button", { name: "1,0" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À 0,9, 10 groupes : des secteurs restent en morceaux ; à 1,0, 4 groupes, exactement les quatre secteurs ; à 1,2, 1 groupe : tout est réuni/);
  expect(reading(/^Les groupes sont exactement les quatre secteurs/)).toBeInTheDocument();
  expect(screen.getByText(/le nombre de groupes se choisit après coup, en coupant l’arbre à la hauteur voulue/)).toBeInTheDocument();
});

test("over 20 days only 6 stocks out of 12 are grouped alike in two periods, against 12 over 250", async () => {
  open("/");
  const quiz = quizOf(/^Avec seulement 20 jours de rendements par période/);
  await userEvent.setup().click(within(quiz).getByRole("button", { name: "la moitié environ" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 6 sur 12 seulement : sur 20 jours, les corrélations sont surtout du bruit.* Avec 250 jours, 12 sur 12/);
  expect(reading(/^Sur 20 jours, 6 titres sur 12 sont rangés pareil sur les deux périodes, et 8 sur 12/)).toBeInTheDocument();
});
