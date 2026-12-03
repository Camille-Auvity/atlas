import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import BiasVariance from "./BiasVariance";
import CrossValidation from "./CrossValidation";
import TrainTest from "./TrainTest";

const open = (page: React.JSX.Element) => render(<MemoryRouter>{page}</MemoryRouter>);
const stat = (name: string | RegExp) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent;

test("testing on the training points removes the generalization gap", async () => {
  open(<TrainTest />);
  expect(stat("Écart de généralisation")).not.toBe("0,000");
  await userEvent.setup().click(screen.getByRole("button", { name: "Tester sur l'entraînement" }));
  expect(stat("Erreur test")).toBe(stat("Erreur entraînement"));
});

test("stepping through random splits changes the test error", async () => {
  open(<TrainTest />);
  const before = stat("Erreur test");
  await userEvent.setup().click(screen.getByRole("button", { name: "Étape suivante" }));
  expect(screen.getByText("découpage 2 / 50")).toBeInTheDocument();
  expect(stat("Erreur test")).not.toBe(before);
});

test("a single sample has no variance; more samples reveal it", async () => {
  open(<BiasVariance />);
  const user = userEvent.setup();
  expect(screen.getByText("tirage 8 / 60")).toBeInTheDocument();
  for (let i = 0; i < 7; i++) await user.click(screen.getByRole("button", { name: "Étape précédente" }));
  expect(stat("Variance en x₀")).toBe("0,0000");
  await user.click(screen.getByRole("button", { name: "Étape suivante" }));
  expect(stat("Variance en x₀")).not.toBe("0,0000");
});

test("the degree tab and the degree slider work together", async () => {
  open(<BiasVariance />);
  await userEvent.setup().click(screen.getByRole("tab", { name: "L'erreur selon le degré" }));
  expect(screen.getByRole("img", { name: /en fonction du degré/i })).toBeInTheDocument();
  const before = stat("Biais² en x₀");
  fireEvent.change(screen.getByRole("slider", { name: "Quel degré pour la courbe ?" }), { target: { value: "1" } });
  expect(stat("Biais² en x₀")).not.toBe(before);
});

test("leave-one-out runs one round per point", async () => {
  open(<CrossValidation />);
  expect(screen.getByText("tour 1 / 5")).toBeInTheDocument();
  await userEvent.setup().click(screen.getByRole("button", { name: "Un bloc par point" }));
  expect(screen.getByText("tour 1 / 30")).toBeInTheDocument();
});

test("an expanding window never validates the first block", async () => {
  open(<CrossValidation />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Fenêtre croissante" }));
  expect(screen.getByText("tour 1 / 4")).toBeInTheDocument();
});
