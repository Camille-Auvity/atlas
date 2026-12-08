import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import Scaling from "./Scaling";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Scaling /></MemoryRouter>);
const card = () => screen.getByRole("region", { name: "Résultat" });
const stat = (name: string) => within(card()).getByText(name, { selector: "dt" }).nextElementSibling!.textContent!.replace(/\s/g, " ");
const sentence = () => card().querySelector("p")!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
const rows = (table: string | RegExp) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent!.replace(/\s/g, " ")));
const text = (e: Element) => e.textContent!.replace(/\s/g, " ");

const WRITE = "Comment écrire les deux colonnes ?";
const FAR = "Quel revenu déclare un client hors norme ?";
const UNIT = "En quelle unité écrire le revenu ?";
const STANDARD = "Standardiser les colonnes d’abord ?";
const RISE = "De combien de points les nouveaux clients sont-ils plus endettés ?";
const SIZE = "Combien de nouveaux clients arrivent ensemble ?";
const WHOSE = "Avec quels nombres les écrire ?";
const PLACE = "Place des 9 clients sur 10 du milieu sur l’axe";

describe("scaling the columns", () => {
  test("one income column written four ways, with a client far from the others", async () => {
    open();
    expect(stat(PLACE)).toBe("38,8 %");
    expect(sentence()).toMatch(/^Centrer et réduire change les nombres, pas le dessin/);
    expect(stat("Un revenu de 36 000 € s’écrit")).toBe("−0,179");
    expect(screen.getByRole("img", { name: /^Les revenus des 300 clients, centrés-réduits/ })).toBeInTheDocument();
    // The error is that of both columns written alike: the page says so where it asks.
    expect(screen.getAllByText(/Le taux d’endettement est réécrit de la même façon\.$/).length).toBeGreaterThan(0); // also in the lesson, kept behind
    set(FAR, 4);
    expect(stat(PLACE)).toBe("0,5 %");
    expect(sentence()).toMatch(/Le client hors norme prend l’essentiel de la place\./);
    expect(screen.getByRole("img", { name: /^Les revenus des 301 clients/ })).toBeInTheDocument();
    await choose(WRITE, "rognées, puis centrées-réduites");
    expect(stat(PLACE)).toBe("71,7 %");
    await choose(WRITE, "telles quelles");
    expect(stat("Un revenu de 36 000 € s’écrit")).toBe("36 000 €");
    expect(stat("Le plus haut revenu s’écrit")).toBe("10 000 000 €");
  });

  test("four methods, the income in three units, standardised or not", async () => {
    open();
    await press("Qui y est sensible");
    expect(stat("Erreur des plus proches voisins")).toBe("28,4 %");
    expect(sentence()).toMatch(/^Avec le revenu en euros, sans standardiser, les plus proches voisins et la régression ridge/);
    const bars = () => screen.getByRole("group", { name: "Les erreurs des quatre méthodes, ici et sur colonnes standardisées" });
    expect(bars().querySelectorAll(".pair-track")).toHaveLength(8);
    await choose(UNIT, "millions");
    expect(stat("Erreur des plus proches voisins")).toBe("16,9 %");
    await choose(STANDARD, "oui");
    expect(stat("Erreur de la régression ridge")).toBe("16,4 %");
    expect(sentence()).toMatch(/l’unité n’a plus d’effet/);
    expect(text(bars())).toContain("Arbre de décision");
  });

  test("new clients, more indebted, written with their numbers or with those of the training", async () => {
    open();
    await press("De nouveaux clients");
    expect(stat("Défauts annoncés pour le lot")).toBe("55,0 %");
    expect(stat("Risque réel moyen (simulé)")).toBe("53,8 %");
    await choose(WHOSE, "les leurs");
    expect(stat("Défauts annoncés pour le lot")).toBe("27,6 %");
    expect(screen.getByText(/les nouveaux sont comptés autour de leur propre moyenne/)).toBeInTheDocument();
    set(RISE, 0);
    expect(stat("Défauts annoncés pour le lot")).toBe("27,6 %");
    expect(screen.getByRole("slider", { name: RISE }).closest("label")).toHaveTextContent("+0 point");
    expect(screen.getByRole("slider", { name: RISE }).closest("label")).not.toHaveTextContent("+0 points");
    set(RISE, 10);
    set(SIZE, 0);
    expect(stat("Risque annoncé pour ce client")).toBe("10,8 %");
    expect(sentence()).toMatch(/^Seul, ce client est sa propre moyenne/);
  });

  test("each way of being misled is repaired", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await choose(WRITE, "rognées, puis centrées-réduites");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("La pénalité dépend de l’unité");
    await choose(UNIT, "euros");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await choose(STANDARD, "oui");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Les poids avec et sans pénalité" })).toBeInTheDocument();
    await press("Les nouveaux, mesurés à leur propre aune");
    await choose(WHOSE, "ceux de l’entraînement");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the lesson goes further: which methods mind the scale, and the pitfalls", () => {
    open("/");
    expect(rows("Qui est sensible à l’échelle").map((r) => [r[0], r[2]])).toEqual([
      ["k plus proches voisins", "oui"], ["Machine à vecteurs de support", "oui"], ["k-means", "oui"], ["Analyse en composantes principales", "oui"],
      ["Ridge et lasso", "oui"], ["Réseau de neurones", "oui"], ["Moindres carrés (prédictions)", "non"], ["Arbres et forêts", "non"],
    ]);
    expect(rows(/^Le revenu de 36.000.€ selon l’écriture$/).map((r) => r[0])).toEqual(["centrée-réduite", "entre 0 et 1", "rognée, puis centrée-réduite"]);
    expect(rows("L’erreur de quatre méthodes selon l’unité")[3]).toEqual(["standardisé", "17,0 %", "16,4 %", "16,2 %", "18,1 %"]);
    expect(screen.getByText(/au prix de la queue de la distribution/)).toBeInTheDocument();
    expect(screen.getByText(/en deçà du repère des 1 % ou au-delà de celui des 99 %/)).toBeInTheDocument();
    expect(text(screen.getByText(/^Séance 5/))).toMatch(/77,2 %.*77,9 %.*0,59.*2,5 %.*0,755/);
    expect(screen.getByRole("link", { name: "les plus proches voisins" })).toHaveAttribute("href", "/k-plus-proches-voisins");
    expect(screen.getByRole("link", { name: "la régression ridge" })).toHaveAttribute("href", "/ridge");
  });

  test("the memo gives the formula, the pitfalls, and what goes beyond the slides", () => {
    open("/?moment=memo");
    expect(screen.getByRole("heading", { name: "En une phrase" })).toBeInTheDocument();
    expect(screen.getByText("La fuite d’information")).toBeInTheDocument();
    const source = screen.getByText(/^Source : .*séance 1/);
    expect(source).toHaveTextContent(/séance 3.*séance 5.*séance 6/);
    expect(source).toHaveTextContent(/La mise entre 0 et 1, .*vont au-delà des diapositives/);
  });
});
