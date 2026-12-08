import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { expect, test } from "vitest";
import Losses from "./Losses";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Losses /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const number = (text: string) => Number(text.replace(/\s/g, "").replace("−", "-").replace(",", ".").replace(/%$/, ""));
const value = (name: string) => number(stat(name));
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const sentence = () => within(screen.getByRole("region", { name: "Résultat" })).getByText(/\.$/, { selector: "p" }).textContent;

const HEIGHT = "À quelle hauteur placer le point à l’écart ?";
const PLACE = "Où le placer de gauche à droite ?";
const THRESHOLD = "À partir de quel écart Huber cesse-t-il d’élever au carré ?";
const MARGIN = "Quelle est sa marge ?";
const SCORE = "Quel est le score du modèle ?";

test("the point set apart turns the squared line and hardly the two others", () => {
  open();
  const squared = () => value("Pente, perte au carré");
  expect(squared()).toBeCloseTo(0.42, 2);
  expect(value("Pente, perte absolue")).toBeCloseTo(0.76, 2);
  expect(value("Pente sans le point à l’écart")).toBeCloseTo(0.79, 2);
  set(HEIGHT, -1.8);
  expect(squared()).toBeCloseTo(0.1, 2);
  expect(value("Pente, perte absolue")).toBeCloseTo(0.76, 2);
  set(HEIGHT, 0.8);
  expect(sentence()).toMatch(/presque la même chose/);
  expect(screen.getByRole("img", { name: /trois droites/ })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /coût d’un écart/ })).toBeInTheDocument();
});

test("from the keyboard too, the point can be taken to the middle, far from the others", () => {
  open();
  set(PLACE, -0.18);
  set(HEIGHT, 2);
  expect(sentence()).toMatch(/sans presque faire pivoter/);
  expect(screen.getByRole("slider", { name: HEIGHT })).toHaveAttribute("step", "0.01");
});

test("a very high threshold makes Huber's line that of least squares", () => {
  open();
  set(THRESHOLD, 5);
  set(HEIGHT, -0.2);
  expect(stat("Pente, perte de Huber")).toBe(stat("Pente, perte au carré"));
});

test("a margin is paid differently by the four losses", async () => {
  open();
  await press("Classer avec une marge");
  set(MARGIN, -1);
  expect(["0/1", "Logistique", "Charnière", "Au carré"].map(stat)).toEqual(["1", "1,313", "2,000", "4,000"]);
  set(MARGIN, 2);
  expect(["0/1", "Logistique", "Charnière", "Au carré"].map(stat)).toEqual(["0", "0,127", "0,000", "1,000"]);
  expect(sentence()).toMatch(/tire le point en arrière/);
  expect(screen.getByRole("img", { name: /quatre pertes selon la marge/ })).toBeInTheDocument();
});

test("sure and wrong, the two slopes part", async () => {
  open();
  await press("Juger une probabilité");
  set(SCORE, -8);
  expect(value("Pente, entropie croisée")).toBeCloseTo(-1, 3);
  expect(Math.abs(value("Pente, erreur au carré"))).toBeLessThan(0.001);
  expect(sentence()).toMatch(/dans l’erreur/);
  set(SCORE, 0);
  expect(stat("Probabilité donnée à la bonne réponse")).toBe("50,0 %");
  expect(screen.getByRole("img", { name: /deux pertes selon le score/ })).toBeInTheDocument();
});

test("each broken loss is repaired by its own setting", async () => {
  open("/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  expect(screen.queryByRole("slider")).not.toBeInTheDocument();
  await press("Huber");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  set(THRESHOLD, 2);
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Trop bien classés");
  expect(screen.getByText("frontière au carré sans le groupe")).toBeInTheDocument();
  await press("Absolue");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Charnière");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();

  await press("Faux, et presque immobile");
  set("Quelle taille de pas ?", 5);
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  await press("Entropie croisée");
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  expect(screen.getByRole("img", { name: /probabilité après chaque pas/ })).toBeInTheDocument();
});

test("the formula is that of the point set apart in the lesson", () => {
  open("/");
  fireEvent.change(screen.getByRole("slider", { name: HEIGHT }), { target: { value: "-0.2" } });
  // The line of the other points passes at 0,77 under x = 0,85: the miss is −0,97.
  const term = (name: string) => screen.getByText(name).nextElementSibling!.textContent;
  expect(term("l’écart du point à la droite des autres")).toBe("−0,97");
  expect(term("son coût au carré")).toBe("0,94");
  expect(term("son coût en valeur absolue")).toBe("0,97");
  expect(term("son coût selon Huber, seuil 0,2")).toBe("0,35");
});

test("the lesson goes further: the mean against the median by hand, and which loss to choose", () => {
  open("/");
  const table = screen.getByRole("table", { name: "Une seule réponse pour 1, 2, 3, 4 et 100" });
  const rows = within(table).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent!.replace(/\s/g, "")));
  expect(rows).toEqual([
    ["sommedesécartsaucarré", "7610", "9415"],
    ["sommedesécartsabsolus", "156", "101"],
    ["sommedeHuber,seuil1", "307", "198"],
  ]);
  expect(within(screen.getByRole("table", { name: "Quelle perte choisir, et quand" })).getAllByRole("row").length).toBeGreaterThan(5);
  expect(document.body.textContent).not.toMatch(/loin du bon côté/);
  expect(screen.getByText(/Beaucoup l’écrivent divisée par deux/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "la régression linéaire" })).toHaveAttribute("href", "/regression-lineaire");
});

test("the memo gives the formula, the pitfalls, and what goes beyond the slides", () => {
  open("/?moment=memo");
  expect(screen.getByRole("heading", { name: "En une phrase" })).toBeInTheDocument();
  expect(screen.getByText("Le carré sur les points très bien classés")).toBeInTheDocument();
  const source = screen.getByText(/^Source : .*séances 1/);
  expect(source).toHaveTextContent(/séance 5/);
  expect(source).toHaveTextContent(/la marge .*au-delà des diapositives/);
});
