import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { MIXED } from "../lib/challenges/mixture";
import { em, startAt } from "../lib/demos/mixture";
import Mixture from "./Mixture";

const open = () => render(<MemoryRouter><Mixture /></MemoryRouter>);
const card = () => screen.getByRole("region", { name: "Résultat" });
const text = (e: Element) => e.textContent!.replace(/\s/g, " ");
const stat = (name: string) => text(within(card()).getByText(name, { selector: "dt" }).nextElementSibling!);
const sentence = () => card().querySelector("p")!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
const next = (times: number) => { for (let i = 0; i < times; i++) fireEvent.click(screen.getByRole("button", { name: "Étape suivante" })); };
const rows = (table: string | RegExp) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map(text));

const START = "Quel départ au hasard ?";
const COMPONENTS = "Combien de composantes ?";
const SHAPE = "Quelle forme de nuages ?";
const KIND = "Quelle forme de composantes ?";
const FLOOR = "Combien ajouter à chaque variance ?";
const STARTS = "Combien de départs essayer ?";
const LOGLIK = "Log-vraisemblance";
const frames = (seed: number) => em(MIXED.points, startAt(MIXED.points, 3, seed)).frames.length;

describe("a Gaussian mixture, step by step", () => {
  test("the shares are given, the components refitted, and the algorithm stops on its own", () => {
    open();
    expect(stat(LOGLIK)).toBe("–");
    expect(sentence()).toMatch(/^Les composantes sont posées, rondes et de même poids/);
    expect(screen.getByRole("img", { name: "Les observations, les composantes et leurs parts" })).toBeInTheDocument();
    next(1);
    expect(sentence()).toMatch(/^Chaque point reçoit une part de chaque composante, jamais un tout ou rien/);
    expect(screen.getByText("tour 1 : donner les parts")).toBeInTheDocument();
    next(1);
    expect(sentence()).toMatch(/^Chaque composante est refaite avec ses parts/);
    next(frames(9));
    expect(stat(LOGLIK)).toBe("306");
    expect(sentence()).toMatch(/^L’algorithme s’est arrêté : la log-vraisemblance \(306\) ne monte plus/);
    expect(stat("Meilleur de dix départs")).toBe("306");
  });

  test("an unlucky start stops on a poorer fit than the best of ten", () => {
    open();
    set(START, 16);
    expect(screen.getByRole("slider", { name: START }).closest("label")).toHaveTextContent("n° 16");
    next(frames(16));
    expect(stat(LOGLIK)).toBe("270");
    expect(sentence()).toMatch(/moins bon que les 306 du meilleur de dix départs/);
  });
});

describe("soft against hard", () => {
  test("two bands: round components cut them across like k-means, free ones follow them", async () => {
    open();
    await press("Des parts, pas un choix");
    expect(stat("Points bien rangés par le mélange")).toBe("55 %");
    expect(stat("Points bien rangés par k-means")).toBe("55 %");
    expect(sentence()).toMatch(/coupe lui aussi les bandes en travers/);
    await choose(KIND, "libre, étirée et inclinée");
    expect(stat("Points bien rangés par le mélange")).toBe("100 %");
    expect(stat("Points partagés (aucune part de 90 %)")).toBe("0");
    expect(sentence()).toMatch(/chaque bande est une composante/);
    await choose(SHAPE, "un grand groupe et un petit");
    expect(stat("Points bien rangés par k-means")).toBe("83 %");
    expect(sentence()).toMatch(/mord sur le grand groupe/);
    await choose(SHAPE, "trois groupes de formes différentes");
    expect(sentence()).toMatch(/Trois groupes de formes et de tailles différentes/);
  });
});

describe("how many components", () => {
  test("the likelihood keeps rising, BIC bottoms out at three", async () => {
    open();
    await press("Combien de composantes");
    expect(stat("Critère BIC")).toBe("−466");
    expect(sentence()).toMatch(/plus haute qu’avec 3/);
    set(COMPONENTS, 3);
    expect(stat("Critère BIC")).toBe("−524");
    expect(sentence()).toMatch(/BIC est à son plus bas/);
    expect(stat("Paramètres libres")).toBe("17");
    set(COMPONENTS, 2);
    expect(sentence()).toMatch(/des groupes sont fondus en un/);
    expect(screen.getByRole("img", { name: "BIC selon k" })).toBeInTheDocument();
  });
});

describe("a component that falls onto one point", () => {
  test("it shrinks to nothing and the likelihood rewards it, until the variances are given a floor", async () => {
    open();
    await press("Une composante sur un point");
    expect(stat("Composantes sur un seul point")).toBe("1");
    expect(sentence()).toMatch(/^Une composante est posée sur l’observation isolée/);
    expect(stat("Écart-type de la plus étroite")).toBe("0,001");
    await choose(FLOOR, "0,001");
    expect(stat("Composantes sur un seul point")).toBe("0");
    expect(sentence()).toMatch(/restent distincts/);
    await choose(FLOOR, "0,01");
    expect(sentence()).toMatch(/élargis/);
  });
});

describe("the three ways of being misled", () => {
  test("each is repaired", async () => {
    open();
    await tab("Casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await choose(STARTS, "dix");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("Trop de composantes");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    set(COMPONENTS, 3);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Meilleure log-vraisemblance selon k" })).toBeInTheDocument();
    await press("Une composante qui s’effondre");
    await choose(FLOOR, "0,0001");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await choose(FLOOR, "0,001");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });
});

describe("the course", () => {
  test("the shapes of the components, the count by BIC, and what goes beyond the slides", async () => {
    open();
    await tab("Cours");
    const shapes = rows("Part des points bien rangés selon la forme des composantes");
    expect(shapes.map((r) => r[0])).toEqual(["trois groupes de formes différentes", "deux bandes allongées", "un grand groupe et un petit"]);
    expect(shapes[1]).toEqual(["deux bandes allongées", "55 %", "55 %", "100 %", "100 %"]);
    expect(shapes[2].slice(1)).toEqual(["83 %", "100 %", "100 %", "100 %"]);
    const counts = rows("La log-vraisemblance et BIC selon le nombre de composantes");
    expect(counts).toHaveLength(8);
    expect(counts[2]).toEqual(["3", "17", "306", "−524"]);
    expect(screen.getByText(/ici, 3 composantes, soit le vrai nombre de groupes/)).toBeInTheDocument();
    expect(screen.getByText(/Les composantes 1, 2 et 3 d’un départ ne sont pas celles d’un autre/)).toBeInTheDocument();
    const source = screen.getByText(/^Source : .*séance 6/);
    expect(source).toHaveTextContent(/Les mélanges à deux dimensions, .*vont au-delà des diapositives/);
    expect(within(source).getByRole("link", { name: "k-means" })).toHaveAttribute("href", "/k-means");
    expect(within(source).getByRole("link", { name: "la détection de régimes" })).toHaveAttribute("href", "/detection-de-regimes");
  });
});
