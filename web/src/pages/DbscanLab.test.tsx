import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Dbscan from "./Dbscan";

const open = () => render(<MemoryRouter><Dbscan /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const NEAR = "Voisins dans son cercle";
const JOINED = "Points rattachés";
const RIGHT = "Points dans le bon groupe";
const RADIUS = "Quel rayon autour de chaque point (ε) ?";

test("a point is at the core, on the border or noise according to what its circle holds", () => {
  open();
  expect(stat("Nature du point")).toBe("au cœur");
  expect(value(NEAR)).toBeGreaterThanOrEqual(8);
  set(RADIUS, 0.02);
  expect(stat("Nature du point")).toBe("bruit");
  expect(screen.getByText(/c’est du bruit/)).toBeInTheDocument();
});

test("the groups spread point by point", async () => {
  open();
  await press("La propagation, pas à pas");
  const all = value(JOINED);
  await press("Réinitialiser");
  expect(stat(JOINED)).toBe("0");
  await press("Étape suivante");
  expect(stat(JOINED)).toBe("1");
  expect(all).toBeGreaterThan(50);
});

test("the right radius finds the crescents, and none suits unequal densities", async () => {
  open();
  await press("Choisir le rayon");
  expect(value(RIGHT)).toBeLessThan(50);
  set("Quel rayon essayer sur ces formes (ε) ?", 0.06);
  expect(stat(RIGHT)).toBe("100 %");
  await press("Densités inégales");
  expect(value(RIGHT)).toBeLessThan(75);
  expect(screen.getByText(/Aucun rayon/)).toBeInTheDocument();
});

test("the groups found are told next to those expected, and the distances are drawn at their own scale", async () => {
  open();
  await press("Choisir le rayon");
  expect(value("Groupes trouvés (2 attendus)")).toBeGreaterThan(2);
  const ticks = () => [...screen.getByRole("img", { name: /Le rayon dont chaque point/ }).querySelectorAll("text")].map((t) => t.textContent);
  expect(ticks()).toContain("0,1");
  expect(ticks()).not.toContain("0,2");
  set("Quel rayon essayer sur ces formes (ε) ?", 0.18);
  expect(ticks()).toContain("0,2");
});

test("each broken run is repaired by its own setting", async () => {
  open();
  await tab("Casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quel rayon autour de chaque point (ε) ?", 0.06);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Le bruit qui fait pont");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Combien de voisins pour être au cœur (minPts) ?", 8);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Des anomalies qui passent");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set("Quel rayon autour de chaque point (ε) ?", 0.12);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the course sheet sorts eight values by hand, and says it goes beyond the course", async () => {
  open();
  await tab("Cours");
  const table = screen.getByRole("table", { name: "Le calcul à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => within(r).getAllByRole("cell").map((c) => c.textContent));
  expect(rows.map((r) => r[0])).toEqual(["2", "3", "3", "2", "2", "3", "2", "1"]);
  expect(rows.map((r) => r[1])).toEqual(["bord", "cœur", "cœur", "bord", "bord", "cœur", "bord", "bruit"]);
  expect(rows.map((r) => r[2])).toEqual(["1", "1", "1", "1", "2", "2", "2", "—"]);
  expect(screen.getByText(/Au-delà des diapositives/)).toBeInTheDocument();
});
