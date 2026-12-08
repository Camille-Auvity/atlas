import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import Encoding from "./Encoding";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Encoding /></MemoryRouter>);
const card = () => screen.getByRole("region", { name: "Résultat" });
const text = (e: Element) => e.textContent!.replace(/\s/g, " ");
const stat = (name: string) => text(within(card()).getByText(name, { selector: "dt" }).nextElementSibling!);
const sentence = () => card().querySelector("p")!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
const rows = (table: string | RegExp) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map(text));

const SCHEME = "Comment écrire le quartier ?";
const ORDER = "Dans quel ordre numéroter les quartiers ?";
const COLUMNS = "Quelles colonnes écrire ?";
const MOVE = "De combien déplacer la constante ?";
const SALES = "Combien de ventes dans ce quartier ?";
const PULL = "Rapprocher de la moyenne comme avec combien de ventes ?";
const TARGET = "Avec quelle moyenne écrire la commune ?";
const HANDLING = "Avec quoi écrire un quartier jamais vu ?";
const ERROR = "Erreur sur 600 ventes nouvelles";

describe("writing a category as numbers", () => {
  test("a neighbourhood as one number, then as one column each, then numbered by price", async () => {
    open();
    expect(stat(ERROR)).toBe("131 k€");
    expect(sentence()).toMatch(/^Le modèle ne connaît qu’un nombre par quartier/);
    expect(screen.getByRole("img", { name: /^Les prix des ventes de chaque quartier/ })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: ORDER })).toBeInTheDocument();
    await choose(ORDER, "du moins cher au plus cher");
    expect(stat(ERROR)).toBe("43 k€");
    expect(sentence()).toMatch(/il a fallu connaître les prix/);
    await choose(SCHEME, "une colonne par quartier");
    expect(stat(ERROR)).toBe("43 k€");
    expect(sentence()).toMatch(/^Chaque quartier a sa colonne/);
    expect(screen.queryByRole("group", { name: ORDER })).not.toBeInTheDocument();
  });

  test("the columns one by one: the trap has a column too many, and its coefficients move at will", async () => {
    open();
    await press("Les colonnes, une à une");
    expect(stat("Colonnes indépendantes")).toBe("6 sur 6");
    expect(stat("Prix donné à « Centre »")).toBe("387 k€");
    await choose(COLUMNS, "toutes les colonnes et une constante");
    expect(stat("Colonnes indépendantes")).toBe("6 sur 7");
    expect(sentence()).toMatch(/Il n’y a que 6 colonnes indépendantes sur 7/);
    expect(stat("Prix donné à « Centre »")).toBe("387 k€");
    const table = "Les colonnes de chaque quartier et les coefficients ajustés";
    expect(rows(table)).toHaveLength(7);
    set(MOVE, 100);
    // The constant goes up by 100, every neighbourhood down by 100, and the prices stay the same.
    expect(rows(table).at(-1)).toEqual(["autres coefficients (constante + 100)", "411", "41", "−253", "−24", "−153", "128", "−100", ""]);
    expect(stat("Prix donné à « Centre »")).toBe("387 k€");
  });

  test("a neighbourhood with few sales: noisy alone, calmer and biased when pulled toward the average", async () => {
    open();
    await press("Les quartiers rares");
    expect(stat("Écart d’un tirage à l’autre")).toBe("25 k€");
    expect(sentence()).toMatch(/^Avec 3 ventes, l’estimation du prix du quartier change de 25 k€/);
    expect(screen.getByRole("img", { name: /^Les 30 estimations du prix de Île/ }).querySelectorAll("circle")).toHaveLength(30);
    set(SALES, 1);
    expect(stat("Écart d’un tirage à l’autre")).toBe("47 k€");
    expect(sentence()).toMatch(/^Avec 1 vente,/);
    set(SALES, 3);
    set(PULL, 6);
    expect(stat("Écart d’un tirage à l’autre")).toBe("9 k€");
    expect(sentence()).toMatch(/penche : le quartier paraît 141 k€ plus bas qu’il n’est/);
    expect(stat("Estimation moyenne des trente tirages")).toBe("399 k€");
  });

  test("a name that is nearly unique: the mean price with the sale inside, then without it", async () => {
    open();
    await press("Quand le nom est presque unique");
    expect(stat("Erreur sur des ventes nouvelles")).toBe("58 k€");
    expect(stat("Erreur sur les ventes d’entraînement")).toBe("32 k€");
    expect(sentence()).toMatch(/^La moyenne de la commune contient la vente qu’elle décrit/);
    expect(screen.queryByRole("slider", { name: PULL })).not.toBeInTheDocument();
    await choose(TARGET, "sur les autres parts des ventes");
    expect(stat("Erreur sur des ventes nouvelles")).toBe("54 k€");
    expect(sentence()).toMatch(/reste proche de celle sur des ventes nouvelles/);
    expect(screen.getByRole("group", { name: "L’erreur du modèle et celle d’une réponse constante" }).querySelectorAll(".pair-track")).toHaveLength(4);
    await choose(TARGET, "rapprochée de la moyenne générale");
    set(PULL, 8);
    expect(stat("Erreur sur des ventes nouvelles")).toBe("55 k€");
    expect(sentence()).toMatch(/se réduit, sans disparaître/);
  });

  test("each way of being misled is repaired", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await choose(SCHEME, "une colonne par quartier");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("Un quartier jamais vu");
    await choose(HANDLING, "le quartier de référence");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await choose(HANDLING, "le prix moyen de tous");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Le prix annoncé pour Université, puis le prix réel" })).toBeInTheDocument();
    await press("La moyenne qui triche");
    await choose(TARGET, "sur les autres parts des ventes");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the lesson goes further: it compares the ways of writing a neighbourhood", () => {
    open("/");
    expect(rows("L’erreur selon l’écriture du quartier")).toEqual([
      ["un nombre, ordre alphabétique", "2", "2", "131 k€"], ["un nombre, ordre au hasard", "2", "2", "131 k€"], ["un nombre, du moins cher au plus cher", "2", "2", "43 k€"],
      ["une colonne par quartier", "6", "6", "43 k€"], ["une colonne de moins et une constante", "6", "6", "43 k€"], ["toutes les colonnes et une constante", "7", "6", "43 k€"],
    ]);
    expect(rows("Ce que le modèle répond pour un quartier jamais vu")).toEqual([
      ["des zéros partout", "0 k€", "316 k€"], ["le quartier de référence", "452 k€", "147 k€"], ["le prix moyen de tous", "359 k€", "65 k€"],
    ]);
    expect(screen.getByText(/Le piège des variables indicatrices\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "la mise à l’échelle" })).toHaveAttribute("href", "/mise-a-l-echelle");
    expect(screen.getByRole("link", { name: "la régression logistique" })).toHaveAttribute("href", "/regression-logistique");
  });

  test("the memo gives the formula, the pitfalls, and what goes beyond the slides", () => {
    open("/?moment=memo");
    expect(screen.getByRole("heading", { name: "En une phrase" })).toBeInTheDocument();
    expect(screen.getByText("Le piège des variables indicatrices")).toBeInTheDocument();
    const source = screen.getByText(/^Source : .*séance 1/);
    expect(source).toHaveTextContent(/séances 4 et 5/);
    expect(source).toHaveTextContent(/Les codes numérotés, .*vont au-delà des diapositives/);
  });
});
