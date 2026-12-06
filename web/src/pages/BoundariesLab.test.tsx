import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import Boundaries from "./Boundaries";
import { fx, FT } from "../components/lab/featureView";

const open = () => render(<MemoryRouter><Boundaries /></MemoryRouter>);
const card = () => screen.getByRole("region", { name: "Résultat" });
const stat = (name: string) => within(card()).getByText(name, { selector: "dt" }).nextElementSibling!.textContent!.replace(/\s/g, " ");
const sentence = () => card().querySelector("p")!.textContent!.replace(/\s/g, " ");
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
const rows = (table: string | RegExp) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent!.replace(/\s/g, " ")));

const WORLD = "Quelle est la vraie règle ?";
const MODEL = "Quel modèle apprend ?";
const FIRST = "Quel est le premier modèle ?";
const SECOND = "Quel est le second ?";
const LIMIT = "Jusqu’où vont les données ?";
const CURVE = "Quelles colonnes donner à la régression ?";
const AXES = "Quelles colonnes l’arbre regarde-t-il ?";
const DEPTH = "Combien de questions de suite l’arbre peut-il poser ?";
const COLLECT = "Combien de clients recueillir au-delà de x₁ = 0,65 ?";
const ERROR = "Erreur sur 2 000 clients de test";

describe("decision boundaries compared", () => {
  test("one model at a time, with the six of them side by side underneath", async () => {
    open();
    expect(stat(ERROR)).toBe("19,4 %");
    expect(sentence()).toMatch(/^La frontière est faite de marches parallèles aux axes/);
    expect(stat("La vraie règle, sur les mêmes tests")).toBe("11,6 %");
    expect(screen.getByRole("img", { name: "Les 200 clients d’entraînement et la frontière : arbre" })).toBeInTheDocument();
    expect(screen.queryByText(/ne traverse pas le carré/)).not.toBeInTheDocument();
    await choose(MODEL, "droite (logistique)");
    expect(stat(ERROR)).toBe("35,1 %");
    expect(sentence()).toMatch(/elle ne traverse même pas le carré : le modèle répond « remboursé » partout/);
    // A map with nothing on it says why.
    expect(screen.getByText("La frontière ne traverse pas le carré : le modèle répond « remboursé » partout.")).toBeInTheDocument();
    const six = screen.getByRole("group", { name: "Les six modèles sur les mêmes clients" });
    expect(within(six).getAllByRole("img")).toHaveLength(6);
    expect(six.textContent!.replace(/\s/g, " ")).toContain("réseau · 16,1 %");
    expect(six.textContent!.replace(/\s/g, " ")).toContain("droite (logistique) · 35,1 % · aucune frontière");
    await choose(MODEL, "forêt");
    expect(stat(ERROR)).toBe("16,4 %");
    await choose(WORLD, "une diagonale");
    expect(stat(ERROR)).toBe("11,0 %");
    expect(stat("La vraie règle, sur les mêmes tests")).toBe("5,3 %");
  });

  test("two models of the same grade that decide differently", async () => {
    open();
    await press("Deux modèles côte à côte");
    expect(stat("Clients de test jugés différemment")).toBe("6,2 %");
    expect(sentence()).toMatch(/^Presque la même erreur, mais 124 clients sur 2 000/);
    expect(stat("Erreur, forêt")).toBe(stat("Erreur, SVM à noyau"));
    expect(screen.getByRole("img", { name: "Où les deux modèles répondent pareil, et où ils diffèrent" })).toBeInTheDocument();
    await choose(SECOND, "forêt");
    expect(sentence()).toMatch(/deux fois le même modèle/);
    await choose(FIRST, "droite (logistique)");
    expect(sentence()).toMatch(/qui se trompe le plus au total qui a raison : droite/);
  });

  test("clients that stop before the edge of the square", async () => {
    open();
    await press("Loin des données");
    await choose(MODEL, "droite (logistique)");
    expect(stat("Erreur là où il n’a vu personne")).toBe("66,5 %");
    expect(sentence()).toMatch(/points d’erreur de plus que la vraie règle/);
    await choose(MODEL, "SVM à noyau");
    expect(stat("Erreur là où il n’a vu personne")).toBe("20,5 %");
    set(LIMIT, 4);
    expect(stat("Erreur là où il n’a vu personne")).toBe("—");
    expect(sentence()).toMatch(/aucune zone n’est inconnue/);
  });

  test("the unknown zone is named against the right side of the plot, whatever the limit", async () => {
    open();
    await press("Loin des données");
    set(LIMIT, 3);
    const name = screen.getByText("personne ici");
    expect(name.getAttribute("text-anchor")).toBe("end");
    expect(Number(name.getAttribute("x"))).toBeLessThanOrEqual(fx(1));
    // Above the plot, so that it never lies across the line, however narrow the zone.
    expect(Number(name.getAttribute("y"))).toBeLessThan(FT);
    // The plot clips what it holds to its square: a name above it must sit outside that group.
    expect(name.closest("[clip-path]")).toBeNull();
    expect(screen.getByText("jusqu’à 0,4")).toBeTruthy();
  });

  test("the line of the third challenge opens a zone, and does not claim no client lies beyond it", async () => {
    open();
    await tab("Casser");
    await press("Sûr de lui, là où il n’a rien vu");
    await choose(COLLECT, "30");
    expect(screen.getByText("début de la zone nouvelle")).toBeInTheDocument();
    expect(screen.queryByText("limite des clients d’entraînement")).toBeNull();
  });

  test("the words claim no more than the numbers", async () => {
    open();
    expect(screen.getByText(/La vraie règle dessine un disque, avec du hasard en plus/)).toBeInTheDocument();
    await tab("Cours");
    expect(screen.getByText(/plus d’une centaine de clients sur 2 000/)).toBeInTheDocument();
    expect(screen.queryByText(/des centaines de clients/)).toBeNull();
  });

  test("the three challenges are repaired by their settings", async () => {
    open();
    await tab("Casser");
    expect(stat("Erreur de la régression logistique")).toBe("35,1 %");
    await choose(CURVE, "avec leurs carrés");
    expect(sentence()).toMatch(/^Réparé : avec les carrés/);
    await press("Un escalier sur une diagonale");
    expect(stat("Erreur de l’arbre")).toBe("13,9 %");
    set(DEPTH, 8);
    expect(sentence()).toMatch(/^Pas encore/);
    await choose(AXES, "x₂ − x₁ et x₁ + x₂");
    expect(stat("Erreur de l’arbre")).toBe("5,3 %");
    await press("Sûr de lui, là où il n’a rien vu");
    expect(stat("Erreur au-delà de x₁ = 0,65")).toBe("94,1 %");
    await choose(COLLECT, "30");
    await choose(MODEL, "arbre");
    expect(sentence()).toMatch(/^Réparé/);
    expect(screen.getByRole("img", { name: /^230 clients et la frontière : arbre/ })).toBeInTheDocument();
  });

  test("the course gives the line in figures, the six shapes and every error", async () => {
    open();
    await tab("Cours");
    const shapes = rows("Six modèles, six formes");
    expect(shapes.map((r) => r[0])).toEqual(["droite (logistique)", "15 voisins", "arbre", "forêt", "SVM à noyau", "réseau"]);
    const errors = rows("L’erreur de test, règle par règle");
    expect(errors).toHaveLength(7);
    expect(errors[0]).toEqual(["droite (logistique)", "8,3 %", "35,1 %", "28,6 %"]);
    expect(errors[6]).toEqual(["la vraie règle", "5,3 %", "11,6 %", "16,5 %"]);
    const formula = document.querySelector(".formula")!.textContent!.replace(/\s/g, " ");
    expect(formula).toContain("−0,643");
    expect(formula).toContain("10,221");
    expect(document.querySelector(".course")!.textContent).toMatch(/Source : Introduction to Machine Learning/);
  });
});
