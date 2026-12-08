import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Backprop from "./Backprop";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Backprop /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const sentence = () => within(screen.getByRole("region", { name: "Résultat" })).getByText(/\.$/, { selector: "p" }).textContent;
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
const lines = () => within(screen.getByRole("list", { name: "Le calcul de cette étape" })).getAllByRole("listitem").map((li) => li.textContent);
const cells = (table: string) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));

const STEP = "À quelle étape en est le calcul ?";
const WANTED = "Quelle réponse attendait-on ?";
const WHICH = "Quel poids regarder ?";
const MOVE = "Où placer ce poids ?";

test("the backward pass of the course, one step at a time", async () => {
  open();
  expect(stat("La réponse du réseau, ŷ")).toBe("2,500");
  expect(sentence()).toMatch(/neurone 1 est éteint/);
  expect(lines()[0]).toBe("z₁ = 1 + 0,5 × 1 + (−1) × 2 = −0,500");
  // Short enough to stay beside the question on a phone.
  expect(screen.getByRole("slider", { name: STEP }).closest("label")!.querySelector("output")!.textContent).toBe("1 sur 5");
  await press("Étape suivante");
  expect(stat("L’erreur en sortie, ŷ − y")).toBe("0,500");
  set(STEP, 2);
  expect(stat("La pente sur v₂")).toBe("0,500");
  set(STEP, 3);
  expect(stat("L’erreur arrivée au neurone 2")).toBe("1,000");
  expect(lines()[0]).toBe("erreur au neurone 1 = 0,5 × 1 × 0 = 0,000");
  set(STEP, 4);
  expect(stat("Pentes nulles")).toBe("4 sur 9");
  expect(lines()).toHaveLength(6);
  expect(screen.getByRole("button", { name: "Étape suivante" })).toBeDisabled();
  set(WANTED, 2.5);
  expect(sentence()).toMatch(/les neuf pentes sont nulles/);
  expect(screen.getByRole("img", { name: /réseau du cours/ })).toBeInTheDocument();
  // Brackets belong to the calculation, not to a setting.
  set("Que vaut x₁ ?", -1.5);
  expect(screen.getByRole("slider", { name: "Que vaut x₁ ?" }).closest("label")!.querySelector("output")!.textContent).toBe("−1,5");
  expect(screen.getByRole("link", { name: "le passage avant en détail" })).toHaveAttribute("href", "/propagation-avant");
});

test("one weight under the glass: the backward pass and the nudge agree, except at a corner", async () => {
  open();
  await press("Un poids à la loupe");
  expect(stat("La pente par rétropropagation")).toBe("2,000");
  expect(stat("Mesurée en bougeant le poids")).toBe("2,000");
  await choose(WHICH, "b₁");
  set(MOVE, 0.5);
  expect(stat("La pente par rétropropagation")).toBe("0,000");
  expect(stat("Mesurée en bougeant le poids")).toBe("0,250");
  expect(sentence()).toMatch(/^Au coude/);
  expect(screen.getByRole("img", { name: /la perte selon ce poids/ })).toBeInTheDocument();
  expect(document.body.textContent).toContain("w₂₁ va de x₁ au neurone 2");
});

test("where the answer is right and a sum is zero, the nudge shows nothing either", async () => {
  open();
  set("Que vaut x₁ ?", -2);
  set("Que vaut x₂ ?", -2);
  set(WANTED, 2.5);
  await press("Un poids à la loupe");
  await choose(WHICH, "w₂₁");
  set(MOVE, -2);
  expect(stat("La pente par rétropropagation")).toBe("0,000");
  expect(stat("Mesurée en bougeant le poids")).toBe("0,000");
  expect(sentence()).toMatch(/^La perte ne bouge pas/);
});

test("what the slopes cost, in multiplications counted from the shape of the network", async () => {
  open();
  await press("Ce que ça coûte");
  expect(stat("Un poids à la fois, face à la rétropropagation")).toBe("105 fois plus");
  expect(stat("Nombres à corriger")).toBe("249");
  expect(stat("Le retour, en passages avant")).toBe("1,4");
  expect(sentence()).toMatch(/^Pour obtenir toutes les pentes, un poids à la fois demande 105 fois plus/);
  expect(screen.getByRole("img", { name: /multiplications selon la largeur/ })).toBeInTheDocument();
});

test("each mistake in the backward pass is repaired by the right choice", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await choose("Par quoi multiplier l’erreur qui traverse un neurone ?", "par g′(z)");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Corrigé trop tôt");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await choose("Quand corriger les poids de sortie ?", "après tout le retour");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Les pentes qui s’accumulent");
  await choose("Quand remettre les pentes à zéro ?", "à chaque mini-lot");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /perte au fil des époques/ })).toBeInTheDocument();
  expect(document.body.textContent).toContain("le calcul juste au même pas (tirets)");
  expect(document.body.textContent).toContain("bougeant chaque nombre du réseau d’un millionième");
}, 30000);

test("the formula of the going-further sheet follows the weight looked at in the lesson", async () => {
  open("/");
  await choose(WHICH, "v₂");
  await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
  const more = document.querySelector("details.more[open]") as HTMLElement;
  const term = (name: string) => within(more).getByText(name).nextElementSibling!.textContent;
  expect(term("l’erreur arrivée au neurone")).toBe("0,500");
  expect(term("ce qui est entré par ce poids")).toBe("1,000");
  expect(term("la pente de ce poids")).toBe("0,500");
});

test("the going-further sheet works the slides' example, and says what goes beyond them", async () => {
  open("/");
  await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
  expect(cells("Le retour sur l’exemple du cours").map((r) => [r[0], r[2]])).toEqual([
    ["v₁", "0,000"], ["v₂", "0,500"], ["c", "0,500"],
    ["w₁₁", "0,000"], ["w₁₂", "0,000"], ["b₁", "0,000"],
    ["w₂₁", "1,000"], ["w₂₂", "2,000"], ["b₂", "1,000"],
  ]);
  expect(cells("Ce que coûtent toutes les pentes")).toHaveLength(3);
  const said = document.body.textContent;
  expect(said).toContain("au coude b₁ = 1,5, le retour donne 0,000 et la mesure 0,250");
  expect(said).toContain("« pour environ le coût de deux passages avant »");
  expect(said).toMatch(/le retour seul coûte de 1,1 à 2,0 passages avant, et l’aller avec le retour de 2,1 à 3,0/);
  expect(said).toContain("pour environ le coût de deux passages avant.");
  expect(said).not.toContain("pour au plus le coût");
  expect(said).toContain("sur ce tirage");
  expect(said).toContain("zero_grad");
  expect(screen.getByRole("link", { name: "un pas de descente sur le même exemple" })).toHaveAttribute("href", "/reseau-de-neurones");
}, 30000);

test("the memo cites the slides, goes beyond them and points to the neighboring entries", () => {
  open("/?moment=memo");
  const source = screen.getByText(/^Source : .*séance 5/);
  expect(source).toHaveTextContent(/le coude de la ReLU en 0, zero_grad .*vont au-delà des diapositives/);
  expect(source).toHaveTextContent(/popularisée par l’article/);
  expect(source).toHaveTextContent(/Rumelhart, Hinton et Williams, 1986/);
  const to = (name: string) => screen.getAllByRole("link", { name }).map((a) => a.getAttribute("href"));
  expect(to("Propagation avant")).toContain("/propagation-avant");
  expect(to("Réseau de neurones")).toContain("/reseau-de-neurones");
});
