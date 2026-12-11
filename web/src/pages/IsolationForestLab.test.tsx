import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import IsolationForest from "./IsolationForest";

afterEach(cleanup);

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><IsolationForest /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
const number = (text: string) => Number(text.replace(/\s*%$/, "").replace(",", "."));
const HEAD = "Score du point";

describe("isolation forest: the workshop", () => {
  test("it opens on a far point: a high score, isolated in few cuts, against the cuts of an average point", () => {
    open();
    expect(number(stat(HEAD))).toBeGreaterThan(0.7);
    expect(number(stat("Coupes en moyenne"))).toBeLessThan(0.5 * number(stat("Point moyen, c(ψ)")));
    expect(within(screen.getByRole("region", { name: "Résultat" })).getByText(/quelques coupes au hasard suffisent/)).toBeInTheDocument();
  });

  test("a point at the centre of the cloud scores low, and needs more cuts than an average point", async () => {
    open();
    await press("au centre du nuage");
    expect(number(stat(HEAD))).toBeLessThan(0.45);
    expect(number(stat("Coupes en moyenne"))).toBeGreaterThan(number(stat("Point moyen, c(ψ)")));
    expect(screen.getByText(/il est au cœur du nuage/)).toBeInTheDocument();
  });

  test("a single tree gives a noisy score and says so; more trees steady the ranking", () => {
    open();
    const few = (slide("Combien d’arbres (B) ?", 1), number(stat("AUC du classement")));
    expect(screen.getByText(/Avec un seul arbre, ce chiffre bouge encore beaucoup/)).toBeInTheDocument();
    slide("Combien d’arbres (B) ?", 100);
    expect(number(stat("AUC du classement"))).toBeGreaterThanOrEqual(few);
    expect(screen.queryByText(/Avec un seul arbre/)).not.toBeInTheDocument();
  });

  test("the plane shows the cuts of the tree beside the score of the average", () => {
    open();
    const figures = screen.getAllByRole("figure");
    expect(figures.map((f) => within(f).getByText(/^Arbre n° 20, ses coupes$|^Score moyen de 20 arbres$/).textContent)).toEqual(["Arbre n° 20, ses coupes", "Score moyen de 20 arbres"]);
  });

  test("the second part opens on a tight group with a large sample, and a share of 12 % flags 39 points", async () => {
    open();
    await press("Où mettre le seuil");
    expect(stat("Alertes")).toBe("39");
    expect(stat("Anomalies plantées")).toBe("40 / 325");
    expect(number(stat("Anomalies retrouvées"))).toBeLessThan(60);
  });

  test("on the round cloud, flagging the true 5 % catches every anomaly and nothing else", async () => {
    open();
    await press("Où mettre le seuil");
    await press("un nuage rond, des anomalies éparses");
    slide("Quelle part des points signaler ?", 5);
    expect(stat("Alertes")).toBe("15");
    expect(number(stat("Alertes justes"))).toBe(100);
    expect(screen.getByText(/Le seuil colle au nombre d’anomalies/)).toBeInTheDocument();
  });

  test("flagging a fifth of the points drowns the anomalies", async () => {
    open();
    await press("Où mettre le seuil");
    await press("un nuage rond, des anomalies éparses");
    slide("Quelle part des points signaler ?", 20);
    expect(number(stat("Alertes justes"))).toBeLessThan(30);
    expect(number(stat("Anomalies retrouvées"))).toBe(100);
    expect(screen.getByText(/noyées/)).toBeInTheDocument();
  });

  test("a small sample hides nothing in the group world: 16 points find the whole group", async () => {
    open();
    await press("Où mettre le seuil");
    const before = number(stat("AUC"));
    await press("16");
    expect(number(stat("AUC"))).toBeGreaterThan(before + 0.05);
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

describe("isolation forest: the challenges", () => {
  test("a tight group hides with 256 points per tree; 16 repair it, 64 do not", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    expect(screen.getByText(/Parmi les 40 scores les plus hauts, 16 sont de vraies anomalies/)).toBeInTheDocument();
    await press("16");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("64");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  });

  test("three trees are too noisy: 30 repair it", async () => {
    open("/?moment=casser");
    await press("Trop peu d’arbres");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("30");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("a threshold at 0.5 gives too many alerts; 0.6 repairs it, 0.7 misses the anomalies", async () => {
    open("/?moment=casser");
    await press("Un seuil à 0,5");
    expect(screen.getByText(/seule une alerte sur 3 est juste/)).toBeInTheDocument();
    await press("score au-dessus de 0,6");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("score au-dessus de 0,7");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  });
});
