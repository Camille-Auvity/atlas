import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Forward from "./Forward";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Forward /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const OUT = "Sortie ŷ";
const WRONG = "Observations mal classées";
const PIECES = "Morceaux plats du plan";

test("the pass of the course is shown whole, and can be replayed neuron after neuron", async () => {
  open();
  expect(stat(OUT)).toBe("2,5");
  expect(stat("Neurone 1")).toBe("z = −0,5, h = 0");
  expect(stat("Neurone 2")).toBe("z = 1, h = 1");
  await press("Réinitialiser");
  expect(stat(OUT)).toBe("pas encore");
  expect(stat("Neurone 1")).toBe("pas encore");
  await press("Étape suivante");
  expect(stat("Neurone 1")).toBe("z = −0,5, h = 0");
  expect(stat("Neurone 2")).toBe("pas encore");
  expect(screen.getByRole("img", { name: /réseau et les valeurs calculées/ })).toBeInTheDocument();
  set("Que vaut la première entrée ?", -2);
  // The pass already followed is computed again for the new observation.
  expect(stat("Neurone 1")).toBe("z = −2, h = 0");
  expect(stat("Neurone 2")).toBe("pas encore");
});

test("one threshold parts the corners once they are seen through the hidden layer", async () => {
  open();
  await press("Ce que la couche cachée fabrique");
  expect(stat(WRONG)).toBe("2 sur 40");
  set("Où couper dans le nouveau plan ?", 0.6);
  expect(stat(WRONG)).toBe("0 sur 40");
  expect(screen.getByRole("img", { name: /à l’entrée/ })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /après la couche cachée/ })).toBeInTheDocument();
});

test("a deeper network cuts the plane into more pieces, unless it has no ReLU", async () => {
  open();
  await press("Compter les morceaux");
  expect(stat(PIECES)).toBe("4");
  set("Combien de couches cachées ?", 3);
  expect(stat(PIECES)).toBe("13");
  await press("Non");
  expect(stat(PIECES)).toBe("1");
  expect(screen.getByRole("img", { name: /réponse du réseau sur le plan/ })).toBeInTheDocument();
});

test("each broken pass is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Une couche de plus");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Une ReLU entre les couches");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("L’échelle oubliée");
  await press("Les centrer et réduire entre elles");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Reprendre les nombres de l’entraînement");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("La sortie écrasée");
  await press("Sigmoïde");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Aucune");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("the going-further sheet redoes the pass of the slides by hand", async () => {
  open("/");
  await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
  const table = screen.getByRole("table", { name: "La passe à la main" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));
  expect(rows).toEqual([
    ["Neurone 1", "max(0 ; 1 + 0,5×1 − 1×2)", "0"],
    ["Neurone 2", "max(0 ; −1 + 1×1 + 0,5×2)", "1"],
    ["Sortie", "0,5 + 1×0 + 2×1", "2,5"],
    ["Perte", "½ (2,5 − 2)²", "0,125"],
  ]);
  // The same weights and the same observation, with no ReLU: one straight formula answers.
  expect(screen.getByText("ŷ = 2 ici")).toBeInTheDocument();
});

test("the memo cites the slides and points to backpropagation", () => {
  open("/?moment=memo");
  expect(screen.getByText(/^Source : .*séance 5/)).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Rétropropagation" }).map((a) => a.getAttribute("href"))).toContain("/retropropagation");
});
