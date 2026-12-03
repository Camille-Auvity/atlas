import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Lasso from "./Lasso";
import Ridge from "./Ridge";

const stat = (name: string) => screen.getByText(name).nextElementSibling!.textContent;
const slider = () => screen.getByRole("slider", { name: /pénalité/i });

test("moving λ recomputes the errors", () => {
  render(<MemoryRouter><Ridge /></MemoryRouter>);
  const before = stat("Erreur entraînement");
  fireEvent.change(slider(), { target: { value: "90" } });
  expect(stat("Erreur entraînement")).not.toBe(before);
});

test("stepping advances and reset returns to the start", async () => {
  render(<MemoryRouter><Ridge /></MemoryRouter>);
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "Étape suivante" }));
  expect(slider()).toHaveValue("47");
  await user.click(screen.getByRole("button", { name: "Réinitialiser" }));
  expect(slider()).toHaveValue("45");
});

test("a strong LASSO penalty zeroes every coefficient and says so", async () => {
  render(<MemoryRouter><Lasso /></MemoryRouter>);
  const user = userEvent.setup();
  await user.click(screen.getByRole("tab", { name: "Casser" }));
  await user.click(screen.getByRole("button", { name: "Pénaliser à fond" }));
  expect(stat("Coefficients nuls")).toBe("9 / 9");
  expect(screen.getByText(/prédit la moyenne quel que soit x/i, { selector: ".verdict" })).toBeInTheDocument();
});

test("a middle penalty repairs both extremes", async () => {
  render(<MemoryRouter><Ridge /></MemoryRouter>);
  const user = userEvent.setup();
  await user.click(screen.getByRole("tab", { name: "Casser" }));
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider", { name: "Quelle force de pénalité (λ) ?" }), { target: { value: "55" } });
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("LASSO is asked to keep the same variables on two samples, ridge is not", async () => {
  const user = userEvent.setup();
  const { unmount } = render(<MemoryRouter><Lasso /></MemoryRouter>);
  await user.click(screen.getByRole("tab", { name: "Casser" }));
  expect(screen.getByRole("button", { name: /La sélection à l’épreuve/ })).toBeInTheDocument();
  unmount();
  render(<MemoryRouter><Ridge /></MemoryRouter>);
  await user.click(screen.getByRole("tab", { name: "Casser" }));
  expect(screen.queryByRole("button", { name: /La sélection à l’épreuve/ })).not.toBeInTheDocument();
});
