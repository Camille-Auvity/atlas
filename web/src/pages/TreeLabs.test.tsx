import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import DecisionTree from "./DecisionTree";
import RandomForest from "./RandomForest";

const open = (page: React.JSX.Element) => render(<MemoryRouter>{page}</MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (name: string) => Number(stat(name).replace(" %", "").replace(",", "."));
const press = (name: string | RegExp) => userEvent.setup().click(screen.getByRole("button", { name }));

test("the tree is replayed one cut at a time", async () => {
  open(<DecisionTree />);
  const leaves = number("Feuilles");
  await press("Étape précédente");
  expect(number("Feuilles")).toBe(leaves - 1);
});

test("growing to the end memorizes the training sample, pruning repairs it", async () => {
  open(<DecisionTree />);
  await userEvent.setup().click(screen.getByRole("tab", { name: "Casser" }));
  expect(stat("Erreur entraînement")).toBe("0,0 %");
  const grown = number("Feuilles");
  fireEvent.change(screen.getByRole("slider", { name: "Combien élaguer (α) ?" }), { target: { value: "0.03" } });
  expect(number("Feuilles")).toBeLessThan(grown / 2);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("a diagonal border is repaired by switching to a logistic regression", async () => {
  open(<DecisionTree />);
  const user = userEvent.setup();
  await user.click(screen.getByRole("tab", { name: "Casser" }));
  await press("Une frontière en diagonale");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("une régression logistique");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the best cut minimizes the impurity shown by hand", async () => {
  open(<DecisionTree />);
  const user = userEvent.setup();
  const weighted = async () => {
    await user.click(screen.getByRole("tab", { name: "Cours" }));
    const value = within(screen.getByRole("table", { name: "Impureté de la coupe" })).getByRole("row", { name: /Pondéré/ }).textContent!.split("= ")[1];
    await user.click(screen.getByRole("tab", { name: "Manipuler" }));
    return Number(value.replace(",", "."));
  };
  const before = await weighted();
  await press("Couper à la main");
  await press("La meilleure coupe");
  expect(await weighted()).toBeLessThan(before);
});

test("a hundred trees beat the average single tree", () => {
  open(<RandomForest />);
  expect(screen.getByText("arbre 1 / 100")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider", { name: "Combien d’arbres (B) ?" }), { target: { value: "100" } });
  expect(number("Erreur sur du neuf")).toBeLessThan(number("Un arbre seul, en moyenne"));
});

test("bagging is repaired by drawing the variables at random again", async () => {
  open(<RandomForest />);
  await userEvent.setup().click(screen.getByRole("tab", { name: "Casser" }));
  await press("Retirer le tirage des variables");
  expect(screen.getByText(/Bagging \(les 2 variables/)).toBeInTheDocument();
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("1, au sort (forêt)");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the importance of two columns of noise is repaired by permutation", async () => {
  open(<RandomForest />);
  await press("Les colonnes de hasard");
  expect(screen.getByRole("heading", { name: /par permutation/i })).toBeInTheDocument();
  await userEvent.setup().click(screen.getByRole("tab", { name: "Casser" }));
  await press("Croire l’importance par impureté");
  expect(screen.getByText(/ils ne servent à rien/)).toBeInTheDocument();
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("par permutation");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});
