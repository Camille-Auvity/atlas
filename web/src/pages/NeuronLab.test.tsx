import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Neuron from "./Neuron";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Neuron /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace("−", "-").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const OUT = "Sortie pour x = 1";
const SUM = "Somme z pour x = 1";
const SLOPE = "Pente de la perte le long de z";
const LOST = "Perte moyenne";

test("the neuron adds, then applies the function chosen", async () => {
  open();
  expect(value(SUM)).toBe(1);
  expect(value(OUT)).toBeCloseTo(0.731, 2);
  await press("Aucune");
  expect(value(OUT)).toBe(1);
  set("Quel biais ajouter ?", -3);
  expect(value(SUM)).toBe(-1);
  await press("ReLU");
  expect(value(OUT)).toBe(0);
  set("Quel poids donner à l’entrée ?", 0);
  expect(stat("z vaut 0 en x =")).toBe("nulle part");
  expect(screen.getByRole("img", { name: /sortie du neurone selon l’entrée/ })).toBeInTheDocument();
});

test("far on the wrong side, the squared loss gives almost no slope and the log-loss a full one", async () => {
  open();
  await press("La pente qui fait apprendre");
  set("Où en est la somme z ?", -8);
  expect(value(SLOPE)).toBeCloseTo(-1, 2);
  await press("Sigmoïde, perte au carré");
  expect(Math.abs(value(SLOPE))).toBeLessThan(0.001);
  await press("ReLU, perte au carré");
  expect(value(SLOPE)).toBe(0);
  expect(screen.getByRole("img", { name: /perte selon la somme z/ })).toBeInTheDocument();
});

test("the neuron learns pass after pass, and a very large step makes the loss jump", async () => {
  open();
  await press("Apprendre, pas à pas");
  await press("Réinitialiser");
  expect(value(LOST)).toBeCloseTo(0.693, 3);
  await press("Étape suivante");
  expect(value(LOST)).toBeLessThan(0.693);
  expect(screen.getByRole("img", { name: /Perte après chaque passage/ })).toBeInTheDocument();
  set("Quelle taille de pas ?", 6);
  await press("Étape suivante");
  expect(screen.getByText(/vient de remonter/)).toBeInTheDocument();
});

test("each broken neuron is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Perte au carré, dix fois plus longtemps");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Log-loss");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Le neurone éteint");
  set("Quel biais au départ ?", -1.5);
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quel biais au départ ?", -0.5);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Coincé à l’origine");
  await press("Un pas dix fois plus grand");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Un biais");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the three terms of the formula are those of one same neuron", async () => {
  open("/");
  await press("Aucune");
  await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
  const more = document.querySelector("details.more[open]") as HTMLElement;
  // z = a = 1 for an answer of 1: nothing left to correct.
  expect(within(more).getByText("la pente, pour une bonne réponse de 1").nextElementSibling!.textContent).toBe("0,0000");
});

test("the going-further sheet redoes the neuron of the slides by hand, then one step of learning", async () => {
  open("/");
  await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
  const table = screen.getByRole("table", { name: "Un pas à la main" });
  expect(within(table).getAllByRole("columnheader")).toHaveLength(3);
  const rows = within(table).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));
  expect(rows).toEqual([
    ["poids w₁ ; w₂", "0,5 ; −1", "1,12 ; 0,24"],
    ["biais b", "1", "1,62"],
    ["somme z", "−0,5", "3,23"],
    ["sortie a", "0,38", "0,96"],
  ]);
});

test("the memo cites the session of the slides and points to the network", () => {
  open("/?moment=memo");
  expect(screen.getByText(/^Source : .*séance 5, parties D/)).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Réseau de neurones" }).map((a) => a.getAttribute("href"))).toContain("/reseau-de-neurones");
});
