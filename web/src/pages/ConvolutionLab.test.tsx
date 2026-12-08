import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Convolution from "./Convolution";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Convolution /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const CASE = "Valeur de la case";
const STRONGEST = "Réponse la plus forte";
const SIDE = "Côté de la carte de sortie";

test("the filter is slid case after case, and each case is the sum under the window", async () => {
  open();
  expect(stat(CASE)).toBe("3");
  expect(stat("Case")).toBe("ligne 3, colonne 2");
  expect(screen.getByText("Somme ligne par ligne : 1 + 1 + 1 = 3")).toBeInTheDocument();
  await press("Étape suivante");
  expect(stat(CASE)).toBe("0");
  await press("Réinitialiser");
  expect(stat(CASE)).toBe("1");
  expect(stat("Case")).toBe("ligne 1, colonne 1");
  expect(screen.getByRole("img", { name: /image et la fenêtre/ })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /carte de sortie, remplie jusqu’ici/ })).toBeInTheDocument();
});

test("the same window gives nothing to the filter of flat edges", async () => {
  open();
  await press("Bords horizontaux");
  expect(stat(CASE)).toBe("0");
});

test("each filter draws its own map of the same drawing", async () => {
  open();
  await press("Chaque filtre voit autre chose");
  expect(stat(STRONGEST)).toBe("3");
  await press("Netteté");
  expect(stat(STRONGEST)).toBe("5");
  expect(screen.getByRole("img", { name: /dessin de départ/ })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /carte produite par le filtre/ })).toBeInTheDocument();
});

test("the margin and the stride set the size of the map, not the number of weights", async () => {
  open();
  await press("Taille, pas et marge");
  expect(stat(SIDE)).toBe("26");
  expect(stat("Poids et biais du filtre")).toBe("10");
  expect(stat("Couche entièrement reliée")).toMatch(/^530\s660$/);
  set("Quelle marge autour de l’image ?", 1);
  expect(stat(SIDE)).toBe("28");
  set("De combien avance-t-il à chaque pas ?", 4);
  expect(stat(SIDE)).toBe("7");
  expect(stat("Poids et biais du filtre")).toBe("10");
  expect(screen.getByText(/3 dernières colonnes ne sont jamais lues/)).toBeInTheDocument();
  set("Quelle taille de filtre ?", 5);
  expect(stat("Poids et biais du filtre")).toBe("26");
});

test("each broken filter is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Un seuil plus haut");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Retirer la moyenne des poids");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  await press("Passer à côté");
  await press("Un pas de 2");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Un pas de 1");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  await press("La forme tournée");
  await press("Un seuil deux fois plus bas");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Quatre filtres, un par sens");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the going-further sheet redoes one case by hand", async () => {
  open("/");
  await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
  const table = screen.getByRole("table", { name: "Une case à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));
  expect(rows).toEqual([
    ["En haut", "−1×0 + 0×0 + 1×0", "0"],
    ["Au milieu", "−1×0 + 0×1 + 1×1", "1"],
    ["En bas", "−1×0 + 0×1 + 1×1", "1"],
    ["Somme", "0 + 1 + 1", "2"],
  ]);
});

test("the memo cites the course, says what it only names and points to the neighboring entries", () => {
  open("/?moment=memo");
  expect(screen.getByText(/^Source : .*séance 5, partie F, qui la cite en une phrase/)).toBeInTheDocument();
  const to = (name: string) => screen.getAllByRole("link", { name }).map((a) => a.getAttribute("href"));
  expect(to("Propagation avant")).toContain("/propagation-avant");
  expect(to("Réseau de neurones")).toContain("/reseau-de-neurones");
});
