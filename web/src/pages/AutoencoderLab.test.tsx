import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Autoencoder from "./Autoencoder";

const open = () => render(<MemoryRouter><Autoencoder /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const value = (name: string) => Number(stat(name).replace(",", "."));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));

const HEAD = "Erreur sur de nouveaux points";
const PCA = "PCA, 1 composante";

test("with an activation the network follows the bend and beats PCA", () => {
  open();
  expect(value(HEAD)).toBeLessThan(value(PCA) / 2);
  expect(screen.getByText(/suit la courbure/)).toBeInTheDocument();
});

test("without it, the network does no better than PCA", async () => {
  open();
  await press("non : tout est linéaire");
  expect(screen.getByText(/jeu égal/)).toBeInTheDocument();
});

test("on points along a straight line, a line does as well", async () => {
  open();
  await press("une droite");
  expect(screen.getByText(/jeu égal/)).toBeInTheDocument();
});

test("the training can be rewound: before it, the network rebuilds badly", async () => {
  open();
  const trained = value(HEAD);
  await press("Réinitialiser");
  expect(screen.getByText("époque 0 sur 300")).toBeInTheDocument();
  expect(value(HEAD)).toBeGreaterThan(trained * 3);
  await press("Étape suivante");
  expect(screen.getByText("époque 5 sur 300")).toBeInTheDocument();
});

test("on the yield curve the autoencoders win on the training months only", async () => {
  open();
  await press("La courbe des taux");
  expect(await screen.findByText(/moins bon sur de nouveaux mois/, {}, { timeout: 20000 })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /Un nouveau mois/ })).toBeInTheDocument();
  // The simulated months favour PCA: the page has to say so.
  expect(screen.getByText(/additionnés linéairement/)).toBeInTheDocument();
  expect(stat("Autoencodeur, nouveaux mois (pb)")).toMatch(/^\d,\d\d à \d,\d\d$/);
  const before = stat("Écart sur ce mois, autoencodeur");
  fireEvent.change(screen.getByRole("slider", { name: "Quel mois, parmi ceux que le réseau n’a jamais vus ?" }), { target: { value: "40" } });
  expect(stat("Écart sur ce mois, autoencodeur")).not.toBe(before);
}, 30000);

test("each broken autoencoder is repaired by its own setting", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("oui, tanh");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Trop peu de points");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider", { name: "Avec combien de points entraîner le réseau ?" }), { target: { value: "4" } });
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Un goulot trop large");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("1 seul");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the course sheet rebuilds one point by hand and quotes the course's table", async () => {
  open();
  await tab("Cours");
  const hand = screen.getByRole("table", { name: "Reconstruction d’un point" });
  expect(within(hand).getAllByRole("row")).toHaveLength(4);
  const course = screen.getByRole("table", { name: "Erreurs de reconstruction du cours" });
  expect(within(course).getByText("2,85")).toBeInTheDocument();
  expect(screen.getByText(/erreurs en points de base/)).toBeInTheDocument();
});
