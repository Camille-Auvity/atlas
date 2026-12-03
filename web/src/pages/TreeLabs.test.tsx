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

test("growing to the end memorizes the training sample, pruning cuts it back", async () => {
  open(<DecisionTree />);
  await press("Pousser jusqu'au bout");
  expect(stat("Erreur entraînement")).toBe("0,0 %");
  const grown = number("Feuilles");
  await press("Élaguer par validation croisée");
  expect(number("Feuilles")).toBeLessThan(grown / 2);
});

test("the best cut minimizes the impurity shown by hand", async () => {
  open(<DecisionTree />);
  const weighted = () => within(screen.getByRole("table", { name: "Impureté de la coupe" })).getByRole("row", { name: /Pondéré/ }).textContent!.split("= ")[1];
  const before = weighted();
  await userEvent.setup().click(screen.getByRole("tab", { name: "Couper à la main" }));
  await press("La meilleure coupe");
  expect(Number(weighted().replace(",", "."))).toBeLessThan(Number(before.replace(",", ".")));
});

test("a hundred trees beat the average single tree", () => {
  open(<RandomForest />);
  expect(screen.getByText("arbre 1 / 100")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider", { name: "Combien d’arbres (B) ?" }), { target: { value: "100" } });
  expect(number("Erreur sur du neuf")).toBeLessThan(number("Un arbre seul, en moyenne"));
});

test("removing the draw of variables switches to bagging", async () => {
  open(<RandomForest />);
  await press("Retirer le tirage des variables");
  expect(screen.getByRole("button", { name: "les 2 (bagging)" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText(/Bagging \(les 2 variables/)).toBeInTheDocument();
});

test("the importance tab compares impurity with permutation", async () => {
  open(<RandomForest />);
  await press("Croire l'importance par impureté");
  expect(screen.getByRole("heading", { name: /par permutation/i })).toBeInTheDocument();
  expect(screen.getByText(/ils ne servent à rien/)).toBeInTheDocument();
});
