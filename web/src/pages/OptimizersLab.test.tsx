import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Optimizers from "./Optimizers";

const open = () => render(<MemoryRouter><Optimizers /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const sentence = () => within(screen.getByRole("region", { name: "Résultat" })).getByText(/\.$/, { selector: "p" }).textContent;
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
const cells = (table: string) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));

const VALLEY = "Les variables sont-elles corrélées ?";
const KEEP = "Quelle part de vitesse garder ?";
const RATIO = "Quel écart entre les deux pentes ?";
const BATCH = "Combien d’exemples par pas ?";
const DECAY = "Le pas décroît-il au fil des époques ?";
const SIZE = "Quelle taille de pas ?";

test("on the narrow valley, momentum arrives sooner, and too much of it never does", () => {
  open();
  expect(stat("Pas pour arriver, avec momentum")).toBe("53 pas");
  expect(stat("Sans momentum")).toBe("119 pas");
  set(KEEP, 0.7);
  expect(stat("Pas pour arriver, avec momentum")).toBe("32 pas");
  expect(sentence()).toMatch(/3,7 fois plus vite/);
  set(KEEP, 0.99);
  expect(stat("Pas pour arriver, avec momentum")).toBe("jamais en 500 pas");
  expect(sentence()).toMatch(/Trop de momentum/);
  set(VALLEY, 0);
  expect(stat("Sans momentum")).toBe("16 pas");
  expect(screen.getByRole("img", { name: /deux coefficients, vue de dessus/ })).toBeInTheDocument();
});

test("with unequal slopes, each optimiser is given its best step and its first one is shown", async () => {
  open();
  await press("Des pentes inégales");
  expect(stat("Adam arrive en")).toBe("92 pas");
  expect(stat("Descente simple")).toBe("376 pas");
  expect(stat("Momentum 0,9")).toBe("100 pas");
  expect(stat("Momentum, μ réglé aussi")).toBe("47 pas");
  expect(sentence()).toMatch(/En réglant aussi sa part de vitesse/);
  expect(document.body.textContent).toMatch(/vallée en biais de la partie 1 \(ρ = 0,95\), le momentum à 0,9 arrive avant lui/);
  expect(cells("Le premier pas de chaque optimiseur")).toEqual([
    ["descente simple", "0,007", "0,028", "2,8"],
    ["momentum 0,9", "0,005", "0,02", "2"],
    ["Adam", "0,5", "0,5", "0,5"],
  ]);
  set(RATIO, 6);
  expect(stat("Descente simple")).toBe("jamais en 500 pas");
  expect(stat("Adam arrive en")).toBe("92 pas");
  expect(sentence()).toMatch(/n’arrive plus/);
  set(RATIO, 0);
  expect(stat("Descente simple")).toBe("1 pas");
  expect(screen.getByRole("img", { name: /distance à la solution/ })).toBeInTheDocument();
});

test("in the noise, each optimiser is given its own best step", async () => {
  open();
  await press("Dans le bruit");
  const gaps = () => ["Descente simple", "Momentum 0,9", "Adam"].map(stat);
  expect(stat("Le plus petit pire écart")).toBe("Momentum 0,9");
  expect(gaps()).toEqual(["0,0026", "0,0012", "0,0036"]);
  expect(cells("Le pas retenu pour chacun")).toEqual([["descente simple", "0,002"], ["momentum 0,9", "0,0002"], ["Adam", "0,007"]]);
  await choose(BATCH, "32");
  expect(stat("Le plus petit pire écart")).toBe("Adam");
  expect(sentence()).toMatch(/la descente simple reste nettement derrière/);
  await choose(DECAY, "Oui");
  expect(stat("Le plus petit pire écart")).toBe("Momentum 0,9");
  expect(sentence()).toMatch(/les trois restent proches/);
  expect(screen.getByRole("img", { name: /écart au minimum après chaque époque/ })).toBeInTheDocument();
});

test("each broken optimiser is repaired by its own setting", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(KEEP, 0.5);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Adam à pas comptés");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(SIZE, 13);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Le momentum dans le bruit");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  expect(screen.getByText("sans momentum, au pas de départ")).toBeInTheDocument();
  set(SIZE, 1);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the formula follows the momentum chosen in the first part", async () => {
  open();
  set(KEEP, 0.9);
  await tab("Cours");
  const term = (name: string) => screen.getByText(name).nextElementSibling!.textContent;
  expect(term("la part de vitesse gardée")).toBe("0,9");
  expect(term("le pas effectif, quand la pente ne change pas")).toBe("4,36");
});

test("the course redoes two steps by hand and says what goes beyond the slides", async () => {
  open();
  await tab("Cours");
  expect(cells("Deux pas à la main sur (θ − 3)²")).toEqual([
    ["descente simple", "0,600", "1,080"],
    ["momentum 0,9", "0,600", "1,620"],
    ["Adam", "0,100", "0,200"],
  ]);
  expect(within(screen.getByRole("table", { name: "Quel optimiseur choisir, et quand" })).getAllByRole("row").length).toBeGreaterThan(5);
  const source = screen.getByText(/^Source : .*séance 5/);
  expect(source).toHaveTextContent(/Le momentum .*formules d’Adam.*au-delà des diapositives/);
  expect(screen.getByRole("link", { name: "la descente de gradient" })).toHaveAttribute("href", "/descente-de-gradient");
  expect(source).toHaveTextContent(/Adam y est nommé/);
  const said = document.body.textContent;
  expect(said).toContain("de 0,0036 à 0,00055");
  expect(said).toContain("à 0,015 à pas constant, à 0,286 si ce même pas décroît");
  expect(said).toContain("descend à 0,0034");
  expect(said).toContain("en 1 pas, Adam en 92");
  expect(said).toContain("descente simple 108 pas, momentum à 0,9 92, Adam 95, et 29 si l’on règle aussi μ");
  expect(said).toMatch(/Le résumé de la séance 5 .*« ou Adam »/);
  expect(said).not.toMatch(/sans fin|il n’arrive jamais|tient en une phrase/);
});
