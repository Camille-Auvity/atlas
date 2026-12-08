import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Dbscan from "./Dbscan";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Dbscan /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const NEAR = "Voisins dans son cercle";
const JOINED = "Points rattachés";
const RIGHT = "Points dans le bon groupe";
const RADIUS = "Quel rayon autour de chaque point (ε) ?";

test("a point is at the core, on the border or noise according to what its circle holds", () => {
  open();
  expect(stat("Nature du point")).toBe("au cœur");
  expect(value(NEAR)).toBeGreaterThanOrEqual(8);
  set(RADIUS, 0.02);
  expect(stat("Nature du point")).toBe("bruit");
  expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/c’est du bruit/)).toBeInTheDocument();
});

test("the groups spread point by point", async () => {
  open();
  await press("La propagation, pas à pas");
  const all = value(JOINED);
  await press("Réinitialiser");
  expect(stat(JOINED)).toBe("0");
  await press("Étape suivante");
  expect(stat(JOINED)).toBe("1");
  expect(all).toBeGreaterThan(50);
});

test("the right radius finds the crescents, and none suits unequal densities", async () => {
  open();
  await press("Choisir le rayon");
  expect(value(RIGHT)).toBeLessThan(50);
  set("Quel rayon essayer sur ces formes (ε) ?", 0.06);
  expect(stat(RIGHT)).toBe("100 %");
  await press("Densités inégales");
  expect(value(RIGHT)).toBeLessThan(75);
  expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/Aucun rayon/)).toBeInTheDocument();
});

test("the groups found are told next to those expected, and the distances are drawn at their own scale", async () => {
  open();
  await press("Choisir le rayon");
  expect(value("Groupes trouvés (2 attendus)")).toBeGreaterThan(2);
  const ticks = () => [...screen.getByRole("img", { name: /Le rayon dont chaque point/ }).querySelectorAll("text")].map((t) => t.textContent);
  expect(ticks()).toContain("0,1");
  expect(ticks()).not.toContain("0,2");
  set("Quel rayon essayer sur ces formes (ε) ?", 0.18);
  expect(ticks()).toContain("0,2");
});

test("each broken run is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quel rayon autour de chaque point (ε) ?", 0.06);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Le bruit qui fait pont");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de voisins pour être au cœur (minPts) ?", 8);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des anomalies qui passent");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quel rayon autour de chaque point (ε) ?", 0.12);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("going further sorts eight values by hand", async () => {
  open("/");
  await userEvent.setup().click(screen.getByText("L’idée en mots simples, la formule en direct, le calcul à la main et les pièges"));
  const table = screen.getByRole("table", { name: "Le calcul à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => c.textContent));
  expect(rows.map((r) => r[0])).toEqual(["2", "3", "3", "2", "2", "3", "2", "1"]);
  expect(rows.map((r) => r[1])).toEqual(["bord", "cœur", "cœur", "bord", "bord", "cœur", "bord", "bruit"]);
  expect(rows.map((r) => r[2])).toEqual(["1", "1", "1", "1", "2", "2", "2", "—"]);
});

test("the memo says it goes beyond the course and points to its neighbours", () => {
  open("/?moment=memo");
  expect(screen.getByText(/Au-delà des diapositives/)).toBeInTheDocument();
  const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
  expect(hrefs).toEqual(expect.arrayContaining(["/k-means", "/classification-hierarchique", "/melanges-gaussiens", "/detection-de-regimes"]));
});

const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });
const quizOf = (re: RegExp) => screen.getByText(re).closest(".quiz") as HTMLElement;

test("the lesson opens on five steps and a sixth that leads to the workshop", () => {
  open("/");
  expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
  expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
    "Ce que contient un cercle", "Un groupe se propage", "Le rayon décide", "Un seul rayon pour tous", "Le bruit est une réponse", "Et si on casse les réglages ?",
  ]);
  cleanup();
});

test("shrinking the circle to 0,05 turns the first point into a border point, and the sentence to keep is there from the start", async () => {
  open("/");
  const quiz = quizOf(/^Le point n° 1 a 9 voisins dans son cercle de 0,08/);
  await userEvent.setup().click(within(quiz).getByRole("button", { name: "au bord" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Il n’a plus que 6 voisins dans son cercle, sous les 8 demandés\. Mais un point au cœur reste à sa portée : il est au bord\./);
  expect(reading(/^6 points dans son cercle, lui compris : trop peu pour être au cœur, mais un point au cœur est à sa portée/)).toBeInTheDocument();
});

test("the spreading opens two groups on its own and leaves ten points as noise, and the sentence to keep waits for the answer", async () => {
  open("/");
  expect(screen.queryByText(/un groupe se propage de point au cœur en point au cœur ; il prend/)).not.toBeInTheDocument();
  const quiz = quizOf(/^Avec un rayon de 0,08 et 8 voisins, combien de groupes la propagation ouvre-t-elle/);
  await userEvent.setup().click(within(quiz).getByRole("button", { name: "2 groupes" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2 groupes : la propagation s’arrête au bord de chaque nuage, et 10 points restent du bruit/);
  expect(reading(/^La propagation est finie : 2 groupes, le reste est du bruit/)).toBeInTheDocument();
  expect(screen.getByText(/un groupe se propage de point au cœur en point au cœur ; il prend/)).toBeInTheDocument();
});

test("of three radii on the crescents only 0,06 finds both, 0,03 breaks them and 0,1 fuses them", async () => {
  open("/");
  const quiz = quizOf(/^Lequel de ces trois rayons retrouve chacun des deux croissants/);
  await userEvent.setup().click(within(quiz).getByRole("button", { name: "0,06" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À 0,03, 26 % des points sont bien groupés \(11 groupes en miettes\) ; à 0,06, 100 % ; à 0,10, 50 %, les deux croissants soudés en 1\. k-means n’atteint que 78 %\./);
  expect(reading(/^Ce rayon retrouve la forme des groupes/)).toBeInTheDocument();
});

test("no radius suits the tight groups and the loose one, the best reaching 69 %", async () => {
  open("/");
  const quiz = quizOf(/^Existe-t-il un rayon qui retrouve à la fois les deux groupes serrés/);
  await userEvent.setup().click(within(quiz).getByRole("button", { name: "Non, aucun rayon ne convient aux trois" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Sur tous les rayons de 0,01 à 0,2, le meilleur est 0,025 : 69 % des points bien groupés, 2 groupes et 63 points de bruit/);
  expect(reading(/^Aucun rayon ne convient à la fois aux groupes serrés et au groupe lâche/)).toBeInTheDocument();
});

test("widened to 0,3 the radius lets nine abnormal days out of ten pass for ordinary", async () => {
  open("/");
  const quiz = quizOf(/^Avec un rayon de 0,08, les 10 journées anormales sont du bruit/);
  await userEvent.setup().click(within(quiz).getByRole("button", { name: "une seule ou presque" }));
  expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 1 sur 10 : à ce rayon presque toutes ont des voisins/);
  expect(reading(/^Avec un rayon de 0,3\d*, 1 journée anormale sur 10 reste du bruit, et 0 journée ordinaire/)).toBeInTheDocument();
});
