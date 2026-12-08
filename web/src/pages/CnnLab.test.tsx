import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import ConvNet from "./ConvNet";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><ConvNet /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const READ = "Forme reconnue";
const NEW = "Justesse sur de nouvelles images";
const VIEW = "Côté vu par une case";

test("a bar is followed through the trained network, wherever it is drawn", async () => {
  open();
  expect(stat(READ)).toBe("barre debout");
  expect(stat("Poids et biais")).toBe("55");
  await press("Barre penchée");
  expect(stat(READ)).toBe("barre penchée");
  set("À quelle hauteur ?", 7);
  set("Plus à gauche ou à droite ?", 0);
  expect(stat(READ)).toBe("barre penchée");
  expect(screen.getByRole("img", { name: /image donnée au réseau/ })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /probabilités des trois formes/ })).toBeInTheDocument();
  expect(screen.getAllByRole("img", { name: /^Carte du filtre/ })).toHaveLength(4);
});

test("the filters can be watched from their random start", async () => {
  open();
  await press("Les filtres s’apprennent");
  expect(stat(NEW)).toBe("100 %");
  await press("Réinitialiser");
  expect(stat(NEW)).toBe("33 %");
  await press("Étape suivante");
  expect(stat(NEW)).toBe("82 %");
  expect(screen.getByText("Passages : 1 sur 30")).toBeInTheDocument();
});

test("layers and pooling widen what one cell sees", async () => {
  open();
  await press("Ce que voit une case");
  expect(stat(VIEW)).toBe("5 cases");
  await press("Oui");
  expect(stat(VIEW)).toBe("10 cases");
  set("Combien de couches de filtres ?", 4);
  expect(stat(VIEW)).toBe("46 cases");
  expect(stat("Poids et biais des filtres")).toBe("484");
  expect(screen.getByText(/voit toute l’image/)).toBeInTheDocument();
});

test("each broken network is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Quatre fois plus de neurones");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Des filtres qui glissent");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  expect(screen.getAllByRole("img", { name: /^Nouvelle image/ })).toHaveLength(6);
  await press("La place effacée");
  await press("Trois fois plus de filtres");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Un maximum en haut, un en bas");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  await press("Le champ trop étroit");
  await press("Trois fois plus de filtres");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Une seconde couche de filtres");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the going-further sheet pools a small map and counts the weights by hand", async () => {
  open("/");
  await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
  const table = (name: string) => within(screen.getByRole("table", { name })).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));
  expect(table("Un regroupement à la main")).toEqual([
    ["Haut gauche", "max(1 ; 3 ; 2 ; 0)", "3"],
    ["Haut droite", "max(0 ; 2 ; 1 ; 1)", "2"],
    ["Bas gauche", "max(0 ; 0 ; 5 ; 1)", "5"],
    ["Bas droite", "max(4 ; 0 ; 0 ; 2)", "4"],
  ]);
  expect(table("Les poids à compter")).toEqual([
    ["4 filtres", "4 × (9 + 1) = 40", "3 × 4 + 3 = 15", "55"],
    ["relié à tout", "16 × (100 + 1) = 1 616", "3 × 16 + 3 = 51", "1 667"],
  ]);
});

test("the memo cites the course, goes beyond it and points to the neighboring entries", () => {
  open("/?moment=memo");
  expect(screen.getByText(/^Source : .*séance 5, partie F, qui les cite en une phrase/)).toBeInTheDocument();
  const to = (name: string) => screen.getAllByRole("link", { name }).map((a) => a.getAttribute("href"));
  expect(to("Convolution")).toContain("/convolution");
  expect(to("Réseau de neurones")).toContain("/reseau-de-neurones");
});
