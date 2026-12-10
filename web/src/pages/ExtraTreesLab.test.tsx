import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import ExtraTrees from "./ExtraTrees";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><ExtraTrees /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const pct = (text: string) => Number(text.replace(/\s*%$/, "").replace(",", "."));
const HEAD = "Erreur sur des clients neufs";
const names = () => [...screen.getByRole("region", { name: "Graphique" }).querySelectorAll(".legend b")].map((b) => b.textContent);

describe("extra-trees: the workshop", () => {
  test("it opens on extra-trees with leaves of one observation: about one leaf per client, and far fewer cuts compared than the forest", () => {
    open();
    expect(Number(stat("Feuilles par arbre"))).toBeGreaterThan(60);
    expect(Number(stat("Coupes comparées (100 arbres)"))).toBeLessThan(10000);
    expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/presque une par client/)).toBeInTheDocument();
  });

  test("the average of more trees is wrong less often than one tree", () => {
    open();
    slide("Combien d’arbres (B) ?", 100);
    expect(pct(stat(HEAD))).toBeLessThan(pct(stat("Erreur d’un arbre seul")) - 4);
    expect(pct(stat(HEAD))).toBe(pct(stat("Erreur avec 100 arbres")));
  });

  test("a leaf of at least 3 observations lowers the error and shortens the trees", async () => {
    open();
    slide("Combien d’arbres (B) ?", 100);
    const before = pct(stat(HEAD));
    await press("3");
    expect(pct(stat(HEAD))).toBeLessThan(before - 4);
    expect(Number(stat("Feuilles par arbre"))).toBeLessThan(40);
    expect(screen.getByText(/autant d’erreur pour bien moins de calcul/)).toBeInTheDocument();
  });

  test("the random forest compares about ten times more cuts", async () => {
    open();
    const extra = Number(stat("Coupes comparées (100 arbres)"));
    await press("forêt aléatoire (la meilleure coupe)");
    expect(Number(stat("Coupes comparées (100 arbres)"))).toBeGreaterThan(8 * extra);
    expect(screen.getByText(/Elle compare \d+ fois plus de coupes/)).toBeInTheDocument();
  });

  test("the second part opens with two random columns and one feature drawn: the error is higher than without", async () => {
    open();
    await press("Des colonnes de hasard");
    expect(screen.getByText(/passe de .* à .*\. Une seule variable tirée à chaque nœud/)).toBeInTheDocument();
    expect(pct(stat(HEAD))).toBeGreaterThan(pct(stat("Extra-trees sans colonnes de hasard")) + 1.5);
    expect(names()).toEqual(["extra-trees", "forêt aléatoire (pointillés)"]);
  });

  test("drawing all four features brings the error back, and without the columns the option disappears", async () => {
    open();
    await press("Des colonnes de hasard");
    const before = pct(stat(HEAD));
    await press("les 4");
    expect(pct(stat(HEAD))).toBeLessThan(before - 3);
    await press("non");
    expect(screen.queryByRole("button", { name: "les 4" })).not.toBeInTheDocument();
    expect(screen.getByText(/^Sans colonne de hasard/)).toBeInTheDocument();
  });

  test("resetting brings the first settings back", async () => {
    open();
    const first = stat(HEAD);
    slide("Combien d’arbres (B) ?", 100);
    await userEvent.setup().click(screen.getByText("Un autre réglage"));
    await press("Réinitialiser");
    expect(stat(HEAD)).toBe(first);
  });
});

describe("extra-trees: the challenges", () => {
  test("leaves of one observation overfit; at least 3 repair it, at least 12 are too short", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Des coupes tirées au hasard laissent des arbres très profonds/)).toBeInTheDocument();
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("3");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("12");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  });

  test("with random columns, only drawing all four features repairs it", async () => {
    open("/?moment=casser");
    await press("Des colonnes de hasard");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("les 4");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the search of every cut is over budget; random cuts repair it", async () => {
    open("/?moment=casser");
    await press("Trop de coupes à comparer");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("extra-trees (une coupe au hasard)");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });
});
