import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import ModelLab from "./ModelLab";

/** The workshop has the settings and the result card; the lesson and the memo are at `/` and `/?moment=memo`. */
const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><ModelLab /></MemoryRouter>);
const card = () => screen.getByRole("region", { name: "Résultat" });
const text = (e: Element) => e.textContent!.replace(/\s/g, " ");
const stat = (name: string) => text(within(card()).getByText(name, { selector: "dt" }).nextElementSibling!);
const sentence = () => card().querySelector("p")!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
const rows = (table: string | RegExp) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map(text));

const SLOPE = "Quelle pente ?";
const START = "Quel départ ?";
const SHOWN = "Voir le meilleur réglage de l’ordinateur ?";
const FAMILY = "Quelle famille de règles ?";
const SIZE = "Pour quelle surface ?";
const INPUT = "Que regarde la règle ?";
const NOISE = "De combien les loyers varient-ils au hasard ?";
const ERROR = "Erreur sur les 14 logements";
const FRESH = "Erreur sur 300 logements nouveaux";

describe("a rule with two knobs", () => {
  test("set by hand, it is judged on the 14 flats, and the best setting is only shown when asked", async () => {
    open();
    expect(screen.getByRole("img", { name: "Les loyers de 14 logements selon leur surface, et la droite réglée à la main" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "L’erreur de la droite selon sa pente et son départ" })).toBeInTheDocument();
    expect(stat("Meilleur réglage")).toBe("–");
    expect(sentence()).toMatch(/^Votre règle se trompe de \d+ € en moyenne sur les 14 logements/);
    expect(sentence()).not.toMatch(/L’ordinateur a trouvé/);
    set(SLOPE, 8);
    set(START, 430);
    expect(stat(ERROR)).toBe("45 €");
    expect(sentence()).toMatch(/^Votre règle est à peu près aussi bonne que le meilleur réglage/);
    await choose(SHOWN, "oui, le montrer");
    expect(stat("Meilleur réglage")).toBe("45 €");
    expect(sentence()).toMatch(/L’ordinateur a trouvé une pente de 8,0 € par m² et un départ de 433 €/);
  });

  test("one knob right and the other wrong is still far from the best", () => {
    open();
    set(SLOPE, 8);
    set(START, 600);
    expect(sentence()).toMatch(/^Votre règle se trompe de 171 €/);
    expect(sentence()).toMatch(/Monter la pente corrige les grandes surfaces/);
    set(START, 450);
    expect(sentence()).toMatch(/^Votre règle est proche du meilleur réglage/);
    expect(sentence()).toMatch(/quand la pente monte, le départ doit baisser/);
  });
});

describe("families of rules", () => {
  test("more knobs lower the error on the flats seen, and not on new ones", async () => {
    open();
    await press("Des boutons et des réglages");
    const expected: [string, string, string, string][] = [
      ["une constante", "1", "169 €", "171 €"], ["une droite", "2", "45 €", "64 €"], ["une parabole", "3", "44 €", "66 €"], ["une courbe à huit boutons", "8", "23 €", "80 €"],
    ];
    for (const [name, knobs, seen, fresh] of expected) {
      await choose(FAMILY, name);
      expect(stat("Boutons")).toBe(knobs);
      expect(stat("Erreur sur les 14 logements vus")).toBe(seen);
      expect(stat(FRESH)).toBe(fresh);
    }
    expect(sentence()).toMatch(/Huit boutons pour quatorze logements.*plus que la droite \(64 €\)/);
    await choose(FAMILY, "une constante");
    expect(sentence()).toMatch(/^Une constante n’a qu’un bouton/);
    expect(screen.getByRole("img", { name: "Les loyers de 14 logements, de 300 logements nouveaux, et une constante ajustée" })).toBeInTheDocument();
  });
});

describe("a flat never seen", () => {
  test("near the flats seen the line is fair, far from them a curve of eight knobs breaks down", async () => {
    open();
    await press("Un logement jamais vu");
    expect(sentence()).toMatch(/^Dans les surfaces vues \(25 à 95 m²\), la règle annonce \d+ € pour 60 m²/);
    set(SIZE, 160);
    expect(stat("Loyer annoncé")).toBe("1717 €");
    expect(stat("Loyer moyen réel")).toBe("1518 €");
    expect(stat("Écart")).toBe("13 %");
    expect(sentence()).toMatch(/^160 m² est au-delà des surfaces vues \(25 à 95 m²\)/);
    await choose(FAMILY, "une courbe à huit boutons");
    expect(stat("Loyer annoncé")).toBe("plus de 10 000 €");
    expect(stat("Écart")).toBe("plus de 1000 %");
    expect(screen.getByRole("img", { name: "Le loyer annoncé et le loyer réel d’un logement de 160 m²" })).toBeInTheDocument();
    await choose(FAMILY, "une constante");
    set(SIZE, 30);
    expect(sentence()).toMatch(/^Une constante répond 918 € à toute surface/);
  });
});

describe("the simplest answer", () => {
  test("the surface earns something, the street number earns nothing, a curve on it earns less than nothing", async () => {
    open();
    await press("La réponse la plus simple");
    expect(stat(FRESH)).toBe("64 €");
    expect(stat("Réponse la plus simple")).toBe("171 €");
    expect(stat("Part de l’erreur de la réponse simple")).toBe("37 %");
    expect(sentence()).toMatch(/^Avec la surface, la règle se trompe de 64 €/);
    await choose(INPUT, "le numéro de la rue");
    expect(stat("Part de l’erreur de la réponse simple")).toBe("101 %");
    expect(sentence()).toMatch(/Elle n’a rien gagné/);
    await choose(FAMILY, "une courbe à huit boutons");
    expect(stat("Part de l’erreur de la réponse simple")).toBe("223 %");
    expect(sentence()).toMatch(/Pire que ne rien faire/);
    expect(stat("Erreur sur les 14 logements vus")).toBe("124 €");
  });

  test("when the rents vary a great deal at random, even the surface helps little", async () => {
    open();
    await press("La réponse la plus simple");
    set(NOISE, 400);
    expect(sentence()).toMatch(/^La surface n’aide presque pas ici/);
    set(NOISE, 20);
    expect(sentence()).toMatch(/^Avec la surface/);
    expect(screen.getByRole("group", { name: "L’erreur de la règle et celle de la réponse la plus simple" })).toBeInTheDocument();
  });
});

describe("the three ways of being misled", () => {
  test("each is repaired", async () => {
    open();
    await press("Défis");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    set(SLOPE, 8);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    set(START, 430);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("Pire que ne rien faire");
    expect(screen.getByText(/^Pas encore : le numéro de la rue ne dit rien du loyer/)).toBeInTheDocument();
    await choose(INPUT, "la surface");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("Loin des logements vus");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    set(SIZE, 100);
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await choose(FAMILY, "une droite");
    expect(screen.getByText(/^Réparé : .*sort déjà des surfaces vues/)).toBeInTheDocument();
    set(SIZE, 60);
    expect(screen.getByText(/^Réparé : à 60 m², dans les surfaces vues/)).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Le loyer annoncé et le loyer réel d’un logement de 60 m²" })).toBeInTheDocument();
  });
});

describe("the lesson and the memo", () => {
  test("the lesson goes beyond the slides in its tables: the families, parameters against settings, the worth of a rule", () => {
    open("/");
    const families = rows("L’erreur de chaque famille de règles");
    expect(families.map((r) => r[0])).toEqual(["une constante", "une droite", "une parabole", "une courbe à huit boutons"]);
    expect(families[1]).toEqual(["une droite", "2", "45 €", "64 €"]);
    expect(families[3]).toEqual(["une courbe à huit boutons", "8", "23 €", "80 €"]);
    const settings = rows("Paramètres et réglages");
    expect(settings.map((r) => r[0])).toEqual(["Un paramètre", "Un réglage (hyperparamètre)"]);
    expect(settings[0][2]).toBe("l’ordinateur");
    const worth = rows("Une règle face à la réponse la plus simple");
    expect(worth).toHaveLength(4);
    expect(worth[0]).toEqual(["une droite", "la surface", "64 €", "37 %"]);
    expect(worth[3]).toEqual(["une courbe à huit boutons", "le numéro de la rue", "381 €", "223 %"]);
    expect(screen.getByText("915 €")).toBeInTheDocument();
  });

  test("the memo has the pitfalls, the links, and says what goes beyond the slides", () => {
    open("/?moment=memo");
    expect(screen.getByRole("heading", { name: "Ce qui peut mal tourner" })).toBeInTheDocument();
    const source = screen.getByText(/^Source : .*séances 1 et 2/);
    expect(source).toHaveTextContent(/la réponse la plus simple comme point de comparaison et les défis vont au-delà des diapositives/);
    expect(screen.getByRole("link", { name: "train / test" })).toHaveAttribute("href", "/train-test");
    expect(screen.getByRole("link", { name: "biais et variance" })).toHaveAttribute("href", "/biais-variance");
  });
});

describe("the lesson", () => {
  test("its chart follows the step being used: the line, then the families, the flat never seen, the simplest answer", async () => {
    open("/");
    expect(screen.getByRole("img", { name: "Les loyers de 14 logements selon leur surface, et la droite réglée à la main" })).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(within(screen.getAllByRole("group", { name: FAMILY })[0]).getByRole("button", { name: "une courbe à huit boutons" }));
    expect(screen.getByRole("img", { name: /^Les loyers de 14 logements, de 300 logements nouveaux, et une courbe à huit boutons ajustée/ })).toBeInTheDocument();
  });
});
