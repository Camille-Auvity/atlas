import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import LinearRegression from "./LinearRegression";
import LogisticRegression from "./LogisticRegression";

const open = (page: React.JSX.Element) => render(<MemoryRouter>{page}</MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));

test("placing the line on the least squares reaches the minimal loss", async () => {
  open(<LinearRegression />);
  expect(stat("Perte de votre droite")).not.toBe(stat("Perte minimale"));
  await press("Placer sur les moindres carrés");
  expect(stat("Perte de votre droite")).toBe(stat("Perte minimale"));
});

test("one descent step lowers the loss, and moving a slider restarts it", async () => {
  open(<LinearRegression />);
  const value = () => Number(stat("Perte de votre droite")!.replace(",", "."));
  const before = value();
  await press("Étape suivante");
  expect(screen.getByText("pas 1 / 40")).toBeInTheDocument();
  expect(value()).toBeLessThan(before);
  fireEvent.change(screen.getByRole("slider", { name: "Quelle pente (β) ?" }), { target: { value: "2" } });
  expect(screen.getByText("pas 0 / 40")).toBeInTheDocument();
});

test("an outlier changes the estimated slope and says so", async () => {
  open(<LinearRegression />);
  const before = stat("Pente estimée β̂");
  await press("Ajouter un point aberrant");
  expect(stat("Pente estimée β̂")).not.toBe(before);
  expect(screen.getByText(/Un seul point ajouté sur 25/)).toBeInTheDocument();
});

test("the logistic fiche opens on the estimate and can replay the search", async () => {
  open(<LogisticRegression />);
  expect(stat("Log-vraisemblance")).toBe(stat("Maximum atteignable"));
  // Newton's last steps are too small to show; three back is visibly worse.
  for (let i = 0; i < 3; i++) await press("Étape précédente");
  expect(stat("Log-vraisemblance")).not.toBe(stat("Maximum atteignable"));
});

test("a lower threshold catches more recessions", async () => {
  open(<LogisticRegression />);
  const caught = () => Number(within(screen.getByRole("table", { name: "Matrice de confusion" })).getByText(/détectées/).textContent!.split(" ")[0]);
  const before = caught();
  await press("Baisser le seuil");
  expect(caught()).toBeGreaterThan(before);
});

test("perfect separation runs every iteration without settling", async () => {
  open(<LogisticRegression />);
  await press("Séparation parfaite");
  expect(screen.getByText("itération 25 / 25")).toBeInTheDocument();
  expect(screen.getByText(/pas d'estimation finie/)).toBeInTheDocument();
});
