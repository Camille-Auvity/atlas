import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Bagging from "./Bagging";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Bagging /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const output = (name: string) => screen.getByRole("slider", { name }).closest("label")!.querySelector("output")!.textContent;
const sentence = () => within(screen.getByRole("region", { name: "Résultat" })).getByText(/\.$/, { selector: "p" }).textContent;
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
const cells = (table: string) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));

const SIZE = "Combien de clients dans l’échantillon ?";
const DRAWS = "Combien de tirages ?";
const WHICH = "Quel tirage regarder ?";
const MODEL = "Quel modèle apprendre sur chaque tirage ?";
const COUNT = "Combien de modèles moyenner ?";

test("drawing with replacement: who comes back, who is left out, and the spread it gives", async () => {
  open();
  expect(stat("Écart-type des tirages")).toMatch(/^0,04\d\d$/);
  expect(stat("Écart-type par la formule")).toBe("0,0414");
  expect(stat("Part de défauts, échantillon")).toBe("22,0 %");
  expect(sentence()).toMatch(/^Les tirages retrouvent/);
  const shown = () => within(screen.getByRole("list", { name: /les 40 premiers clients/ })).getAllByRole("listitem").map((li) => li.textContent);
  const first = shown();
  expect(first).toHaveLength(40);
  // The lesson, hidden behind the workshop, says the same: only the visible one counts.
  expect(screen.getAllByText(/les 40 premiers clients, sur 100/, { selector: "p" }).filter((p) => !p.closest("[hidden]"))).toHaveLength(1);
  // A default is said, not only drawn.
  expect(first.some((t) => t!.includes("défaut"))).toBe(true);
  expect(first.some((t) => !t!.includes("défaut"))).toBe(true);
  set(WHICH, 2);
  expect(output(WHICH)).toBe("n° 2");
  expect(shown()).not.toEqual(first);
  set(SIZE, 0);
  expect(within(screen.getByRole("list", { name: /les 20 clients/ })).getAllByRole("listitem")).toHaveLength(20);
  expect(screen.getByText(/combien de fois chaque client y entre/)).toBeInTheDocument();
  set(DRAWS, 0);
  expect(sentence()).toMatch(/^Avec 10 tirages/);
  // The draw looked at stays among those made.
  set(DRAWS, 2);
  set(WHICH, 150);
  set(DRAWS, 0);
  expect(output(WHICH)).toBe("n° 10");
  expect(screen.getByRole("img", { name: /part de défauts de chaque tirage/ })).toBeInTheDocument();
});

test("averaging: deep trees gain, a straight line does not", async () => {
  open();
  await press("Moyenner des modèles");
  expect(stat("Erreur de la moyenne, sur des points neufs")).toBe("0,133");
  expect(stat("Le même modèle, une fois sur tout l’échantillon")).toBe("0,190");
  expect(sentence()).toMatch(/^La moyenne se trompe moins que/);
  set(COUNT, 0);
  expect(sentence()).toMatch(/^Un seul modèle/);
  set(COUNT, 6);
  await choose(MODEL, "une droite");
  expect(sentence()).toMatch(/^La moyenne fait à peu près comme/);
  expect(screen.getByRole("img", { name: /les points, la vraie courbe et la moyenne/ })).toBeInTheDocument();
});

test("over many samples, what averaging removes", async () => {
  open();
  await press("Biais et variance");
  expect(stat("Variance, face à un seul modèle")).toBe("divisée par 2,0");
  expect(stat("Variance, un modèle")).toBe("0,0923");
  expect(stat("Variance, moyenne de 50")).toBe("0,0453");
  expect(stat("Biais², un modèle")).toBe("0,0008");
  expect(stat("Biais², moyenne de 50")).toBe("0,0019");
  expect(sentence()).toBe("La moyenne divise la variance par 2,0 et en retire 0,047. Le biais² reste petit : 0,002.");
  expect(screen.getAllByRole("img", { name: /200 échantillons/ })).toHaveLength(2);
  // Two hundred curves would hide one another: forty are drawn.
  expect(screen.getAllByRole("img", { name: /200 échantillons/ })[0].querySelectorAll("[data-curve]")).toHaveLength(40);
  await choose(MODEL, "une droite");
  expect(stat("Variance, face à un seul modèle")).toBe("à peu près la même");
}, 60000);

test("each broken average is repaired by the right choice", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  // A hundred identical trees hide one another, and the legend says so.
  expect(document.body.textContent).toContain("les 100 arbres et l’arbre appris une fois se confondent avec elle");
  await choose("Comment tirer les points de chaque arbre ?", "avec remise");
  expect(document.body.textContent).not.toContain("se confondent avec elle");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("La droite moyennée cent fois");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await choose(MODEL, "un arbre profond");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des mois tirés un par un");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  expect(screen.getByText("Un tirage mois par mois")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /après un tirage mois par mois/ })).toBeInTheDocument();
  expect(document.body.textContent).toContain("sur une autre, les mêmes blocs s’approchent plus ou moins du vrai");
  set("Combien de mois par bloc ?", 3);
  expect(output("Combien de mois par bloc ?")).toBe("12");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /un tirage par blocs/ })).toBeInTheDocument();
  expect(screen.getByText("Un tirage par blocs de 12 mois")).toBeInTheDocument();
}, 30000);

test("the lesson's going-further takes up the slides' examples and says what goes beyond them", async () => {
  open("/");
  const more = screen.getByText(/^L’idée en mots simples, la formule en direct/).closest("details")!;
  await userEvent.setup().click(more.querySelector("summary")!);
  expect(cells("Quatre tirages de six maisons, comme sur les diapositives")).toEqual([
    ["1", "A, A, C, D, F, F", "B, E"], ["2", "B, C, C, D, E, E", "A, F"], ["3", "A, B, B, D, E, F", "C"], ["4", "A, C, D, D, E, F", "B"],
  ]);
  expect(cells("La part de la variance d’un arbre qui reste après la moyenne")).toEqual([
    ["1", "1,00", "1,00", "1,00", "1,00"], ["10", "0,10", "0,37", "0,64", "0,91"], ["100", "0,01", "0,31", "0,60", "0,90"],
  ]);
  const term = (name: string | RegExp) => screen.getByText(name).nextElementSibling!.textContent;
  expect(term("avec n = 100")).toBe("0,366");
  const said = more.textContent;
  expect(said).toContain("0,0028");
  expect(said).toContain("un arbre profond a une variance de 0,092, la moyenne de 50 arbres de 0,045");
  expect(said).toContain("moins de 0,001 pour un arbre, 0,002 pour la moyenne");
  expect(said).toContain("la moyenne de 100 arbres à 3 niveaux se trompe de 0,116, celle de 100 arbres profonds de 0,133");
  expect(said).toContain("de 0,194 à 0,193");
  expect(said).toContain("0,067");
  expect(said).toContain("0,153");
  expect(within(more).getByRole("link", { name: "l’erreur hors du sac, sur la fiche Forêt aléatoire" })).toHaveAttribute("href", "/foret-aleatoire");
}, 30000);

test("the memo says where the slides stop and what goes beyond them", () => {
  open("/?moment=memo");
  const source = screen.getByText(/^Source : .*séance 4/);
  expect(source).toHaveTextContent(/Efron, 1979/);
  // The course does not date bagging: that is said to go beyond it.
  expect(source).toHaveTextContent(/Breiman, en 1996,.*vont au-delà des diapositives/);
  expect(source).toHaveTextContent(/le tirage sans remise.*vont au-delà des diapositives/);
  const seeAlso = screen.getByRole("heading", { name: "Voir aussi" }).closest("section")!;
  expect(within(seeAlso).getByRole("link", { name: "Forêt aléatoire" })).toHaveAttribute("href", "/foret-aleatoire");
});
