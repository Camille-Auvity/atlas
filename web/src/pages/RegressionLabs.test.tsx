import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import LinearRegression from "./LinearRegression";
import LogisticRegression from "./LogisticRegression";

const open = (page: React.JSX.Element, route = "/") => render(<MemoryRouter initialEntries={[route]}>{page}</MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));

test("placing the line on the least squares reaches the minimal loss", async () => {
  open(<LinearRegression />, "/?moment=atelier");
  expect(stat("Perte de votre droite")).not.toBe(stat("Perte minimale"));
  await press("Placer sur les moindres carrés");
  expect(stat("Perte de votre droite")).toBe(stat("Perte minimale"));
});

test("one descent step lowers the loss, and moving a slider restarts it", async () => {
  open(<LinearRegression />, "/?moment=atelier");
  const value = () => Number(stat("Perte de votre droite")!.replace(",", "."));
  const before = value();
  await press("La descente");
  await press("Étape suivante");
  expect(screen.getByText("pas 1 / 40")).toBeInTheDocument();
  expect(value()).toBeLessThan(before);
  await press("Poser la droite");
  fireEvent.change(screen.getByRole("slider", { name: "Quelle pente (β) ?" }), { target: { value: "2" } });
  await press("La descente");
  expect(screen.getByText("pas 0 / 40")).toBeInTheDocument();
});

test("an outlier tilts the slope, and removing it repairs the fit", async () => {
  open(<LinearRegression />, "/?moment=casser");
  expect(screen.getByText(/Un seul point ajouté sur 25/)).toBeInTheDocument();
  const tilted = stat("Pente estimée β̂");
  await press("le retirer");
  expect(stat("Pente estimée β̂")).not.toBe(tilted);
  expect(stat("Pente estimée β̂")).toBe(stat("Pente sans le point"));
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("a squared feature repairs a bell-shaped relation", async () => {
  open(<LinearRegression />, "/?moment=casser");
  await press("Une relation en cloche");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("x²");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the logistic fiche opens on the estimate and can replay the search", async () => {
  open(<LogisticRegression />, "/?moment=atelier");
  expect(stat("Log-vraisemblance")).toBe(stat("Maximum atteignable"));
  // Newton's last steps are too small to show; three back is visibly worse.
  for (let i = 0; i < 3; i++) await press("Étape précédente");
  expect(stat("Log-vraisemblance")).not.toBe(stat("Maximum atteignable"));
});

test("a lower threshold catches more recessions", async () => {
  open(<LogisticRegression />, "/?moment=atelier");
  await press("Le seuil d’alerte");
  const caught = () => Number(within(screen.getByRole("table", { name: "Matrice de confusion" })).getByText(/détectées/).textContent!.split(" ")[0]);
  const before = caught();
  fireEvent.change(screen.getByRole("slider", { name: "À partir de quelle probabilité alerter ?" }), { target: { value: "0.2" } });
  expect(caught()).toBeGreaterThan(before);
});

test("perfect separation never settles, until the slope is penalised", async () => {
  open(<LogisticRegression />, "/?moment=casser");
  await press("Séparation parfaite");
  expect(screen.getByText(/pas d’estimation finie/)).toBeInTheDocument();
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider", { name: "Quelle pénalité sur la pente (λ) ?" }), { target: { value: "0.5" } });
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("a straight line gives impossible probabilities; the S does not", async () => {
  open(<LogisticRegression />, "/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("la courbe en S");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});
