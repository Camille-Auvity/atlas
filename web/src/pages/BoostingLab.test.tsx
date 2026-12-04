import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Boosting from "./Boosting";

const open = () => render(<MemoryRouter><Boosting /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const value = (name: string) => Number(stat(name).replace(",", ".").replace(" %", ""));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const HEAD = "Erreur sur de nouveaux points";
const ETA = "Quelle part de chaque arbre garder (η) ?";
const GAMMA = "Quel gain exiger d’une coupe (γ) ?";

test("the trees are added one by one, from the mean to a close fit", async () => {
  open();
  const fitted = value(HEAD);
  // Even once all are added, the chart of the residuals still shows the tree that would come next.
  const next = () => screen.getByRole("img", { name: /Ce qui reste à expliquer/ }).querySelector("polyline");
  expect(next()).not.toBeNull();
  await press("Réinitialiser");
  expect(screen.getByText("0 arbre sur 100")).toBeInTheDocument();
  expect(screen.getByText(/la moyenne partout/)).toBeInTheDocument();
  expect(value(HEAD)).toBeGreaterThan(fitted * 2);
  await press("Étape suivante");
  expect(screen.getByText("1 arbre sur 100")).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /Ce qui reste à expliquer/ })).toBeInTheDocument();
});

test("deep trees taken whole end up learning the noise", async () => {
  open();
  await press("3");
  set(ETA, 1);
  expect(screen.getByText(/apprend maintenant le bruit/)).toBeInTheDocument();
  expect(stat("Sur l’entraînement")).toBe("moins de 0,001");
});

test("AdaBoost starts from equal weights, and its stumps lower the error", async () => {
  open();
  await press("Peser les erreurs");
  const voted = value("Nouveaux points mal classés");
  await press("Réinitialiser");
  expect(screen.getByText(/pèsent autant/)).toBeInTheDocument();
  expect(value("Nouveaux points mal classés")).toBeGreaterThan(voted * 2);
  await press("Étape suivante");
  expect(screen.getByText(/Une seule souche/)).toBeInTheDocument();
  expect(stat("Sa voix (α)")).toMatch(/\d/);
});

test("gamma takes leaves away and the error comes down", async () => {
  open();
  await press("La retouche de XGBoost");
  expect(screen.getByText(/Aucune retouche/)).toBeInTheDocument();
  const [error, leaves] = [value(HEAD), value("Feuilles gardées")];
  set(GAMMA, 0.1);
  expect(value("Feuilles gardées")).toBeLessThan(leaves / 3);
  expect(value(HEAD)).toBeLessThan(error);
  expect(screen.getByText(/La retouche paie/)).toBeInTheDocument();
});

test("each broken ensemble is repaired by its own setting", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien d’arbres garder ?", 10);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des coupes pour rien");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(GAMMA, 0.1);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des étiquettes fausses");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de souches garder ?", 30);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the course sheet redoes the first tree and the first stump by hand, and says it goes beyond the course", async () => {
  open();
  await tab("Cours");
  const tree = screen.getByRole("table", { name: "Le premier arbre à la main" });
  const rows = within(tree).getAllByRole("row").map((r) => within(r).queryAllByRole("cell").map((c) => c.textContent!));
  const number = (text: string) => Number(text.replace(",", ".").replace("−", "-"));
  // Without lambda, a leaf is the mean of the residuals that fall into it.
  expect(number(rows[3][0])).toBeCloseTo(number(rows[2][0]) / number(rows[1][0]), 2);
  expect(screen.getByRole("table", { name: "La première souche d’AdaBoost" })).toBeInTheDocument();
  expect(screen.getByText(/s’arrête à la forêt aléatoire/)).toBeInTheDocument();
});
