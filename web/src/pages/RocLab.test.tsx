import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import RocCurve from "./RocCurve";

const open = () => render(<MemoryRouter><RocCurve /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });

const SEPARATION = "À quel point les défauts se distinguent-ils des bons clients ?";
const THRESHOLD = "À partir de quelle probabilité refuser le client ?";

test("the ROC curve is drawn, and the AUC opens above one half", () => {
  open();
  expect(screen.getByRole("img", { name: /Courbe ROC/ })).toBeInTheDocument();
  expect(Number(stat("AUC").replace(",", "."))).toBeGreaterThan(0.6);
  expect(screen.getByText(/Un défaut reçoit un score plus élevé/)).toBeInTheDocument();
});

test("pulling the two groups together brings the AUC down to a coin toss", () => {
  open();
  const strong = Number(stat("AUC").replace(",", "."));
  set(SEPARATION, 0);
  expect(Number(stat("AUC").replace(",", "."))).toBeLessThan(strong);
  expect(screen.getByText(/tirage au sort/)).toBeInTheDocument();
});

test("lowering the threshold catches more defaulters and refuses more good clients", () => {
  open();
  const recall = () => Number(stat("Défauts détectés (rappel)").replace(",", ".").replace(" %", ""));
  const refused = () => Number(stat("Bons clients refusés").replace(",", ".").replace(" %", ""));
  const [r0, f0] = [recall(), refused()];
  set(THRESHOLD, 0.15);
  expect(recall()).toBeGreaterThan(r0);
  expect(refused()).toBeGreaterThan(f0);
});

test("the cost part shows the threshold of the costs and a confusion matrix that adds up", async () => {
  open();
  await press("Le seuil et le coût");
  expect(stat("Seuil selon les coûts")).toBe("0,17");
  const matrix = screen.getByRole("table", { name: "Matrice de confusion" });
  const total = (within(matrix).getAllByRole("cell").map((c) => Number(c.textContent!.replace(/\D/g, "").trim() || 0))).reduce((a, b) => a + b, 0);
  expect(total).toBe(4000);
  set(THRESHOLD, 0.17);
  expect(screen.getByText(/moins coûteux|moins de 5 %/)).toBeInTheDocument();
});

test("a higher price for a missed defaulter lowers the threshold of the costs", async () => {
  open();
  await press("Le seuil et le coût");
  set("Un défaut manqué coûte combien de bons clients refusés ?", 10);
  expect(stat("Seuil selon les coûts")).toBe("0,09");
});

test("the default threshold is repaired by reading it from the costs", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(THRESHOLD, 0.17);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("an AUC of 1 is repaired by taking out the leaked column", async () => {
  open();
  await tab("Casser");
  await press("Un AUC de 1,000");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("seulement ce qui est connu à l’octroi");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("a larger test sample steadies the AUC", async () => {
  open();
  await tab("Casser");
  await press("Un petit échantillon de test");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de clients dans chaque échantillon de test ?", 800);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the course sheet redoes the AUC two ways, with the same number", async () => {
  open();
  await tab("Cours");
  const table = screen.getByRole("table", { name: "Deux calculs de l’AUC" });
  const [trapezes, pairs] = within(table).getAllByRole("cell").map((c) => c.textContent);
  expect(trapezes).toBe(pairs);
  expect(screen.getByRole("table", { name: "Points de la courbe ROC" })).toBeInTheDocument();
});
