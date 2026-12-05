import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Embeddings from "./Embeddings";

const open = () => render(<MemoryRouter><Embeddings /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const NEAREST = "Mot le plus proche";
const FAMILY = "Mots près de leur famille";
const FOUND = "Mot trouvé";

test("a word is described by its neighbours, counted raw or weighed", async () => {
  open();
  expect(stat(NEAREST)).toBe("princesse");
  expect(screen.getByRole("img", { name: /mots qui se tiennent près de « reine »/ })).toBeInTheDocument();
  await press("chat");
  expect(stat(NEAREST)).toBe("chien");
  await press("reine");
  await press("PPMI");
  set("Combien de mots de chaque côté ?", 1);
  expect(stat(NEAREST)).toBe("roi");
  expect(screen.getByRole("list", { name: "Quelques phrases du corpus" }).children.length).toBe(4);
});

test("the words are watched joining their family, pass after pass", async () => {
  open();
  await press("Des coordonnées apprises");
  expect(stat(FAMILY)).toBe("16 sur 16");
  await press("Réinitialiser");
  expect(stat(FAMILY)).toBe("3 sur 16");
  expect(screen.getByText("Passages : 0 sur 30")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /seize mots placés/ })).toBeInTheDocument();
});

test("an analogy is computed with the vectors, and fails with two coordinates", async () => {
  open();
  await press("Calculer avec des mots");
  expect(stat(FOUND)).toBe("reine");
  expect(stat("Analogies justes")).toBe("8 sur 8");
  await press("prince − garçon + fille");
  expect(stat(FOUND)).toBe("princesse");
  await press("2");
  expect(stat("Analogies justes")).not.toBe("8 sur 8");
});

test("each broken set of vectors is repaired by its own setting", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  expect(within(screen.getByRole("list", { name: "Les réponses" })).getAllByRole("listitem")).toHaveLength(16);
  await press("Pondérer par PPMI");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Une fenêtre de 2 mots");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  await press("La longueur trompe");
  await press("Cinq fois plus de phrases");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Comparer les angles");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  await press("Trop à l’étroit");
  expect(within(screen.getByRole("list", { name: "Les réponses" })).getAllByRole("listitem")).toHaveLength(8);
  await press("Huit coordonnées");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the course sheet works a PPMI by hand and says the course only announces the subject", async () => {
  open();
  await tab("Cours");
  const table = screen.getByRole("table", { name: "Une PPMI à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));
  expect(rows).toEqual([
    ["une", "40 × 200 / 1 000 = 8", "32", "log₂(32 / 8) = 2"],
    ["règne", "40 × 25 / 1 000 = 1", "8", "log₂(8 / 1) = 3"],
    ["dort", "40 × 100 / 1 000 = 4", "2", "moins que le hasard\u00a0: 0"],
  ]);
  expect(screen.getByText(/^Source : .*annonce les plongements pour la séance 7/)).toBeInTheDocument();
});
