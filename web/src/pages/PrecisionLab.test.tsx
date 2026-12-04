import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import PrecisionRecall from "./PrecisionRecall";

const open = () => render(<MemoryRouter><PrecisionRecall /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const value = (name: string) => Number(stat(name).replace(",", ".").replace(" %", ""));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const THRESHOLD = "À partir de quelle probabilité refuser le client ?";
const SHARE = "Quelle part des clients fait défaut ?";

test("lowering the threshold trades precision for recall", () => {
  open();
  const [p0, r0] = [value("Précision"), value("Rappel")];
  set(THRESHOLD, 0.15);
  expect(value("Rappel")).toBeGreaterThan(r0);
  expect(value("Précision")).toBeLessThan(p0);
});

test("the button goes to the best F1, which no nearby threshold beats", async () => {
  open();
  await press("Aller au meilleur F1");
  const top = value("F1");
  expect(top).toBeGreaterThan(0.5);
  for (const t of [0.15, 0.4, 0.5]) {
    set(THRESHOLD, t);
    expect(value("F1")).toBeLessThanOrEqual(top + 0.002);
  }
});

test("nobody refused leaves the precision undefined rather than invented", () => {
  open();
  set(THRESHOLD, 0.98);
  expect(stat("Précision")).toBe("non définie");
  expect(screen.getByText(/Personne n’est refusé/)).toBeInTheDocument();
});

test("the legend of the chart counts the four cells, which hold every client", () => {
  open();
  const legend = screen.getByRole("group", { name: "Les quatre cases au seuil choisi" });
  const total = within(legend).getAllByText(/^\d/).reduce((sum, cell) => sum + parseInt(cell.textContent!.replace(/\s/g, ""), 10), 0);
  expect(total).toBe(4000);
});

test("rarer defaults sink the precision while the recall barely moves", async () => {
  open();
  await press("Précision contre rappel");
  set(THRESHOLD, 0.3);
  const [p0, r0] = [value("Précision"), value("Rappel")];
  set(SHARE, 0.02);
  expect(value("Précision")).toBeLessThan(p0 / 3);
  expect(Math.abs(value("Rappel") - r0)).toBeLessThan(8);
  expect(screen.getByText(/Sur 100 clients refusés/)).toBeInTheDocument();
});

test("the reassuring accuracy is repaired by lowering the threshold", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(THRESHOLD, 0.26);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the balanced test set is repaired by measuring on the portfolio", async () => {
  open();
  await tab("Casser");
  await press("Un test rééquilibré");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("comme le portefeuille : 2 % de défauts");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the course sheet redoes F1 two ways and recalls the course's matrix", async () => {
  open();
  await tab("Cours");
  const table = screen.getByRole("table", { name: "Calcul de la précision, du rappel et du F1" });
  const cells = within(table).getAllByRole("cell").map((c) => c.textContent);
  expect(cells[cells.length - 1]).toBe(cells[cells.length - 3]);
  expect(screen.getByText(/le F1 de 0,456/)).toBeInTheDocument();
});
