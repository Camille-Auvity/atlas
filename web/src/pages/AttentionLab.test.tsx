import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Attention from "./Attention";

const open = () => render(<MemoryRouter><Attention /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const written = (list: string) => within(screen.getByRole("list", { name: list })).getAllByRole("listitem");

const SENSE = "Sens retenu";
const ANSWER = "Réponse";
const NEXT = "Mot attendu";
const INSIST = "Avec quelle insistance chercher des indices ?";
const READ = "Combien de mots ont été lus ?";

test("a question set by hand decides what « avocat » means", async () => {
  open();
  expect(stat(SENSE)).toBe("juriste");
  expect(stat("Mot le plus regardé")).toBe("tribunal");
  await press("ajoute l’avocat à la salade");
  expect(stat(SENSE)).toBe("fruit");
  await press("l’avocat mange au tribunal");
  set(INSIST, 0);
  expect(stat(SENSE)).toBe("indécis");
  expect(stat("Mot le plus regardé")).toBe("aucun");
  // Two words with the same value share one point, and one name.
  await press("l’avocat plaide au tribunal");
  expect(within(screen.getByRole("img", { name: /deux sens/ })).getByText("plaide, tribunal")).toBeInTheDocument();
});

test("the weights learnt follow the question, pass after pass", async () => {
  open();
  await press("Des poids appris");
  expect(stat(ANSWER)).toBe("princesse");
  expect(stat("Mot le plus regardé")).toBe("princesse");
  expect(stat("Phrases jamais vues réussies")).toBe("12 sur 12");
  await press("Envers qui ?");
  expect(within(screen.getByRole("img", { name: "Où regarde la question" })).getByText("question")).toBeInTheDocument();
  expect(stat(ANSWER)).toBe("roi");
  expect(stat("Mot le plus regardé")).toBe("roi");
  await press("Réinitialiser");
  expect(screen.getByText("Passages : 0 sur 20")).toBeInTheDocument();
  expect(stat("Phrases jamais vues réussies")).not.toBe("12 sur 12");
});

test("the sentence is read word by word, each looking only at those before", async () => {
  open();
  await press("Mot après mot");
  expect(stat(NEXT)).toBe("reine");
  expect(stat("Mots lus")).toBe("6 sur 6");
  // The whole question is too long for a chart's margin: it is called « question » there.
  const map = screen.getByRole("img", { name: /qui regarde quoi/ });
  expect(within(map).getAllByText("question")).toHaveLength(2);
  set(READ, 1);
  expect(stat("Mots lus")).toBe("1 sur 6");
  expect(Number(stat("Probabilité").replace(" %", ""))).toBeLessThan(50);
});

test("each broken head is repaired by its own setting", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  expect(written("Les réponses")).toHaveLength(12);
  await press("Seize nombres par mot");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Donner la place de chaque mot");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  await press("Lire l’avenir");
  expect(written("Les phrases écrites")).toHaveLength(10);
  await press("Cacher les mots qui suivent");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  await press("Un seul mot rafle tout");
  expect(screen.getAllByRole("img", { name: /Les poids d’une question au hasard/ })).toHaveLength(2);
  await press("Diviser par √64");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
}, 60000);

test("the course sheet works an attention by hand and says the course only announces the subject", async () => {
  open();
  await tab("Cours");
  const table = screen.getByRole("table", { name: "Une attention à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));
  expect(rows).toEqual([
    ["A", "2", "7,39", "0,67", "10"],
    ["B", "1", "2,72", "0,24", "4"],
    ["C", "0", "1,00", "0,09", "0"],
  ]);
  expect(screen.getByText(/sortie vaut 7,6/)).toBeInTheDocument();
  expect(screen.getByText(/^Source : .*séance 7/)).toBeInTheDocument();
});
