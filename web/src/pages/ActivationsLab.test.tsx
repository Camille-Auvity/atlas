import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Activations from "./Activations";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Activations /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const sentence = () => within(screen.getByRole("region", { name: "Résultat" })).getByText(/\.$/, { selector: "p" }).textContent;
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
const cells = (table: string) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));

const FN = "Quelle fonction ?";
const SUM = "Quelle somme reçoit le neurone ?";
const DEPTH = "Combien de couches cachées ?";
const SCALE = "Quelle taille pour les poids de départ ?";
const SIZE = "Quelle taille de pas ?";

test("one neuron: its function, and the slope it lets back where its sum stands", async () => {
  open();
  expect(stat("La pente en ce point")).toBe("0,105");
  expect(stat("La sortie g(z)")).toBe("0,881");
  set(SUM, 6);
  expect(sentence()).toMatch(/^Presque plate/);
  await choose(FN, "tanh");
  expect(stat("La pente en ce point")).toBe("2,5 × 10⁻⁵");
  await choose(FN, "ReLU");
  expect(stat("La pente en ce point")).toBe("1,000");
  set(SUM, -1);
  expect(sentence()).toMatch(/^Éteinte/);
  await choose(FN, "ReLU à fuite");
  expect(stat("La pente en ce point")).toBe("0,010");
  expect(screen.getByRole("img", { name: /la fonction et sa pente/ })).toBeInTheDocument();
});

test("through the layers, the first one is compared with the last", async () => {
  open();
  await press("À travers les couches");
  expect(stat("Pente de la couche 1, face à la couche 6")).toBe("350 fois plus petite");
  expect(stat("Couche 1")).toBe("1,4 × 10⁻⁶");
  expect(sentence()).toMatch(/s’éteint en remontant/);
  await choose(FN, "tanh");
  expect(sentence()).toMatch(/comparables|plus grande/);
  set(SCALE, 0);
  expect(sentence()).toMatch(/pentes minuscules/);
  await choose(FN, "ReLU");
  set(SCALE, 5);
  expect(sentence()).toMatch(/pentes sont très grandes/);
  set(DEPTH, 3);
  expect(screen.getByText("Couche 3", { selector: "dt" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /pente de la perte, couche par couche/ })).toBeInTheDocument();
  expect(document.body.textContent).toMatch(/ReLU et de la ReLU à fuite se superposent presque/);
});

test("trained in depth, the sigmoid stays behind the three others, though not with a single layer", async () => {
  open();
  await press("Apprendre en profondeur");
  expect(screen.getByRole("slider", { name: SIZE })).toHaveValue("2");
  expect(stat("Fonctions qui apprennent")).toBe("3 sur 4");
  expect(stat("Sigmoïde")).toBe("55,5 %");
  expect(sentence()).toBe("En fin d’entraînement, la sigmoïde reste sous 80 % de points bien classés.");
  set(DEPTH, 0);
  expect(stat("Fonctions qui apprennent")).toBe("4 sur 4");
  expect(stat("Sigmoïde")).toBe("90,8 %");
  // What the caption says of small steps.
  set(SIZE, 0);
  expect(stat("Sigmoïde")).toBe("55,5 %");
  set(SIZE, 1);
  expect(stat("Sigmoïde")).toBe("49,9 %");
  set(DEPTH, 3);
  set(SIZE, 3);
  expect(sentence()).toMatch(/restent? sous|aucune des quatre/);
  expect(stat("ReLU")).toBe("55,5 %");
  const said = document.body.textContent;
  expect(said).toMatch(/en moyenne sur les 10 dernières époques/);
  expect(said).toMatch(/À petit pas, la sigmoïde reste sous le seuil même avec une seule couche/);
  expect(said).toMatch(/Au-delà de 0,8, une courbe sort du cadre/);
  expect(said).toMatch(/la perte tracée est sa moyenne sur les 5 dernières époques/);
  expect(screen.getByRole("img", { name: /perte au fil des époques/ })).toBeInTheDocument();
}, 30000);

test("each broken network is repaired by its own settings", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  expect(screen.getByText("Perte à la dernière époque", { selector: "dt" })).toBeInTheDocument();
  expect(document.body.textContent).toMatch(/perte moyenne sur les 5 dernières époques/);
  await choose(FN, "tanh");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("La couche qui meurt");
  expect(stat("Neurones jamais positifs, couche 6")).toBe("8 sur 8");
  await choose(FN, "ReLU à fuite");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des poids trop timides");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(SCALE, 2);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
}, 30000);

const going = async () => {
  await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
  return document.querySelector("details.more[open]") as HTMLElement;
};

test("the formula follows the neuron of the lesson", async () => {
  open("/");
  fireEvent.change(screen.getAllByRole("slider", { name: SUM })[0], { target: { value: "0" } });
  const more = await going();
  const term = (name: string) => within(more).getByText(name).nextElementSibling!.textContent;
  expect(term("la somme du neurone")).toBe("0,0");
  expect(term("ce qu’il répond")).toBe("0,500");
  expect(term("ce qu’il laisse remonter")).toBe("0,250");
});

test("going further takes up the neuron that is off in the slides, and the pitfalls give their figures", async () => {
  open("/");
  await going();
  expect(cells("Le premier neurone caché du cours, avec chaque fonction")).toEqual([
    ["sigmoïde", "0,378", "0,235"],
    ["tanh", "−0,462", "0,786"],
    ["ReLU", "0,000", "0,000"],
    ["ReLU à fuite", "−0,005", "0,010"],
  ]);
  expect(cells("Les quatre fonctions")).toHaveLength(4);
  expect(cells("Quelle fonction choisir, et où")).toHaveLength(6);
  const said = document.body.textContent;
  expect(said).toContain("0,25⁶");
  expect(said).toContain("2,4 × 10⁻⁴");
  expect(said).toContain("à η = 0,3 et c = 6, la sigmoïde à 6 couches classe bien 87,9 % des points avec un tirage, 67,2 % avec un autre ; à c = 1, aucun des deux ne dépasse 55,5 %");
  expect(said).toContain("94,7 % des points avec un tirage, 55,5 % avec un autre");
  expect(said).toContain("3 neurones sur 48");
  expect(said).toContain("sur vingt tirages essayés pour la fiche, un seul finit avec une couche entière muette");
  expect(said).not.toContain("plusieurs graines");
  expect(said).toContain("un réseau profond apprend mal, ou pas du tout");
}, 30000);

test("the memo cites the slides, and says what goes beyond them", () => {
  open("/?moment=memo");
  const source = screen.getByText(/^Source : .*séance 5/);
  expect(source).toHaveTextContent(/La tanh.*au-delà des diapositives/);
  expect(screen.getAllByRole("link", { name: "Un neurone seul" }).map((a) => a.getAttribute("href"))).toContain("/neurone");
});
