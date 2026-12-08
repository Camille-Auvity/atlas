import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { readDigits, type DigitReading } from "../lib/demos/confusion";
import { parseDigits } from "../lib/demos/digits";
import { offerReading } from "../lib/digitReadingStore";
import ConfusionMatrix from "./ConfusionMatrix";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><ConfusionMatrix /></MemoryRouter>);
const card = () => screen.getByRole("region", { name: "Résultat" });
const stat = (name: string) => within(card()).getByText(name, { selector: "dt" }).nextElementSibling!.textContent!.replace(/\s/g, " ");
const sentence = () => card().querySelector("p")!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const choose = (question: string, name: string) =>
  userEvent.setup().click(within(screen.getByRole("group", { name: question })).getByRole("button", { name }));
// The lesson stays mounted, hidden, behind the workshop: look only at what is shown.
const shown = (selector: string) => [...document.querySelectorAll(selector)].filter((el) => !el.closest("[hidden]"));
const cell = (name: string) => shown(`[data-cell="${name}"]`)[0];
const rows = (table: string) => within(screen.getByRole("table", { name: table })).getAllByRole("row").slice(1)
  .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent!.replace(/\s/g, " ")));

const WAY = "Dans quel sens lire le tableau ?";
const REFUSE = "À partir de quelle probabilité refuser le client ?";
const SHOWN = "Que montre chaque case ?";
const WRITTEN = "Quel chiffre était écrit ?";
const ANSWERED = "Quelle réponse du modèle regarder ?";
const BOTH = "À partir de quel risque estimé refuser un client, quel que soit son groupe ?";
const KNOWS = "Que sait le modèle du groupe ?";
const FREQUENT = "Combien de fois plus de 7 que des autres chiffres ?";

let digits: DigitReading;
beforeAll(() => {
  digits = readDigits(parseDigits(gunzipSync(readFileSync("public/data/mnist.bin"))));
}, 30000);

describe("with the digits at hand", () => {
  beforeEach(() => offerReading(digits));
  afterEach(() => offerReading(null));

  test("two hundred clients in four cells, read three ways", async () => {
    open();
    expect(stat("Défauts détectés (rappel)")).toBe("63,6 %");
    expect(sentence()).toMatch(/^Sur les 44 clients qui ont fait défaut, 28 sont refusés/);
    expect(cell("tp").textContent).toMatch(/vrais positifs.*28.*63,6 % de sa ligne/);
    expect(cell("tp").querySelectorAll("i")).toHaveLength(28);
    expect(shown("[data-cell] i")).toHaveLength(200);
    await choose(WAY, "par colonne : la décision");
    expect(stat("Refus justifiés (précision)")).toBe("49,1 %");
    expect(cell("tp").textContent).toMatch(/49,1 % de sa colonne/);
    await choose(WAY, "sur tous les clients");
    expect(stat("Bonnes réponses (exactitude)")).toBe("77,5 %");
    expect(stat("Sans jamais refuser")).toBe("78,0 %");
    expect(cell("tp").textContent).toMatch(/14,0 % des 200/);
    set(REFUSE, 0.98);
    await choose(WAY, "par colonne : la décision");
    expect(stat("Refus justifiés (précision)")).toBe("non définie");
    expect(cell("tp").textContent).toMatch(/colonne vide/);
    // "Refus" is masculine: the figure says what is missing rather than "non définie".
    expect(stat("Refus injustifiés")).toBe("aucun refus");
  });

  test("ten digits: a cell of the matrix, its images, and the three ways of colouring it", async () => {
    open();
    await press("Dix chiffres");
    expect(stat("Images bien lues")).toBeDefined();
    expect(sentence()).toMatch(/^11 images de 8 sont prises pour des 3 : 11,0 % des 8, et 10,2 %/);
    expect(stat("Rappel du 8")).toBe("68,0 %");
    expect(stat("Précision du 3")).toBe("74,1 %");
    const matrix = screen.getByRole("group", { name: /matrice des dix chiffres/ });
    expect(within(matrix).getAllByRole("button")).toHaveLength(100);
    const eight = within(matrix).getByRole("button", { name: "8 écrit, 3 répondu : 11 images" });
    expect(eight).toHaveAttribute("aria-pressed", "true");
    expect(eight).toHaveTextContent("11");
    expect(screen.getAllByRole("img", { name: /^Un 8 pris pour un 3, image/ })).toHaveLength(8);
    expect(screen.getByRole("img", { name: "L’image moyenne des 3 appris" })).toBeInTheDocument();
    // Ten averages are compared, not two: the caption says only which of these two the images are closer to.
    expect(screen.getByText("Les images moyennes du 8 et du 3 : celles-ci sont plus proches de la seconde, la plus proche des dix.")).toBeInTheDocument();
    expect(screen.getByText("moyenne des 3")).toBeInTheDocument();
    expect(screen.getByText("Des 8 pris pour des 3, 8 images sur 11")).toBeInTheDocument();
    await userEvent.setup().click(within(matrix).getByRole("button", { name: "1 écrit, 1 répondu : 96 images" }));
    expect(sentence()).toMatch(/^96 images de 1 sont bien lues : le rappel du 1 est de 96,0 %, sa précision de 69,6 %/);
    await choose(SHOWN, "la part de la colonne");
    // The name of a cell holds what it shows.
    expect(within(matrix).getByRole("button", { name: "1 écrit, 1 répondu : 96 images, 70 % de la colonne" })).toHaveTextContent("70");
    set(WRITTEN, 0);
    set(ANSWERED, 1);
    expect(sentence()).toBe("Aucun 0 n’est pris pour un 1.");
    expect(screen.queryByRole("img", { name: /^Un 0 pris pour un 1, image/ })).toBeNull();
    expect(screen.getByText("Aucune image dans cette case.")).toBeInTheDocument();
  });

  test("two groups under one threshold, with a model that knows them or not", async () => {
    open();
    await press("Deux groupes");
    expect(stat("Écart sur les bons clients refusés, en points")).toBe("26,9");
    // The bars of the groups have their own tracks: the shared ".track" draws a mark at its middle.
    expect(document.querySelector(".pair-bars .track")).toBeNull();
    expect(document.querySelectorAll(".pair-bars .pair-track")).toHaveLength(6);
    expect(sentence()).toMatch(/^Les bons clients du groupe A sont refusés plus souvent \(43,5 % contre 16,6 %\), et ses défauts passent moins/);
    expect(screen.getByRole("group", { name: "Matrice du groupe A" })).toHaveTextContent("43,5 %");
    expect(screen.getByRole("group", { name: "Les erreurs des deux groupes côte à côte" })).toHaveTextContent("16,6 %");
    await choose(KNOWS, "il ne le voit pas");
    expect(stat("Écart sur les bons clients refusés, en points")).toBe("10,2");
    // The shifted score only matters to the model that cannot see the group.
    expect(screen.getByText(/Dans le groupe A, tous les clients ont aussi un score un peu plus haut/)).toBeInTheDocument();
    await choose(KNOWS, "il le connaît");
    expect(screen.queryByText(/score un peu plus haut/)).toBeNull();
    expect(screen.getByText(/Ici, chaque groupe a son propre modèle\./)).toBeInTheDocument();
    expect(screen.queryByText(/Le même modèle de crédit/)).toBeNull();
    set(BOTH, 0.6);
    expect(stat("Écart sur les bons clients refusés, en points")).not.toBe("26,9");
    expect(screen.getByRole("group", { name: "Matrice du groupe A" })).not.toHaveTextContent("43,5 %");
  });

  test("each way of being misled is repaired", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await choose("Que valent les quatre nombres, dans l’ordre d’affichage ?", "VN, FP, FN, VP");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Le tableau affiché par le script" })).toHaveTextContent(/6.?676.*vrais négatifs/);

    await press("La case la plus foncée");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    const matrix = () => screen.getByRole("group", { name: /matrice du test où les 7 sont plus nombreux/ });
    const spot = (name: string) => within(matrix()).getByText(name).parentElement!;
    // Nothing is to be pressed here: the cells are not buttons.
    expect(within(matrix()).queryAllByRole("button")).toHaveLength(0);
    expect(spot("7 écrit, 1 répondu : 50 images, l’erreur la plus foncée")).toHaveClass("darkest");
    set(FREQUENT, 2);
    expect(screen.getByText(/^Pas encore : avec ce nombre de 7/)).toBeInTheDocument();
    set(FREQUENT, 1);
    expect(screen.getByText(/Le test compte ici autant d’images de chaque chiffre\./)).toBeInTheDocument();
    expect(screen.queryByText(/compte 1 fois/)).toBeNull();
    set(FREQUENT, 10);
    await choose("Que montre la couleur des cases ?", "la part de la colonne");
    // A cell that holds images never reads as zero.
    const shownCells = [...matrix().querySelectorAll(".tally")].map((c) => c.querySelector("[aria-hidden]")!.textContent);
    expect(shownCells).toContain("<1");
    expect(shownCells).not.toContain("0");
    await choose("Que montre la couleur des cases ?", "la part de la ligne");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    expect(spot("8 écrit, 3 répondu : 11 images, 11 % de la ligne, l’erreur la plus foncée")).toHaveClass("darkest");

    await press("Le même seuil pour deux groupes");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    set("À partir de quel risque refuser un client du groupe B ?", 0.17);
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });

  test("the lesson goes further with the slides' matrices, and the memo says what goes beyond them", async () => {
    open("/");
    expect(rows("La matrice du cours")).toEqual([["défaut", "687", "1 304"], ["pas de défaut", "333", "6 676"]]);
    expect(rows("Ce que la matrice du cours permet de calculer").map((r) => [r[0], r[2]])).toEqual([
      ["Exactitude", "81,8 %"], ["Rappel", "34,5 %"], ["Précision", "67,4 %"], ["Taux de faux positifs", "4,8 %"],
    ]);
    expect(rows("Deux seuils sur les mêmes 10 000 clients").map((r) => r[0])).toEqual(["0,50", "0,22"]);
    expect(rows("L’audit du cours, groupe par groupe")).toEqual([
      ["avec le sexe", "16,2 %", "14,0 %", "44,3 %", "50,6 %"], ["sans le sexe", "13,8 %", "14,3 %", "46,9 %", "50,2 %"],
    ]);
    const digitRows = rows("Chaque chiffre contre les neuf autres");
    expect(digitRows).toHaveLength(10);
    expect(digitRows[1]).toEqual(["1", "96", "4", "42", "96,0 %", "69,6 %"]);
    cleanup();
    open("/?moment=memo");
    const source = screen.getByText(/^Source : .*séance 5/);
    expect(source).toHaveTextContent(/séance 2/);
    expect(source).toHaveTextContent(/l’ordre des cases de scikit-learn, .*vont au-delà des diapositives/);
    expect(source).toHaveTextContent(/MNIST/);
    expect(screen.getAllByRole("link", { name: "Précision, rappel et F1" }).map((a) => a.getAttribute("href"))).toContain("/precision-rappel");
    expect(screen.getAllByRole("link", { name: "Courbe ROC et AUC" }).map((a) => a.getAttribute("href"))).toContain("/courbe-roc");
    expect(screen.getAllByRole("link", { name: "Reconnaître un chiffre" }).map((a) => a.getAttribute("href"))).toContain("/chiffre-dessine");
  });
});

describe("while the digits are not there", () => {
  beforeEach(() => offerReading(null));
  afterEach(() => vi.unstubAllGlobals());

  test("the first part works, the digits say they are loading, and the failure can be retried", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve({ ok: false, status: 404 })));
    open();
    expect(stat("Défauts détectés (rappel)")).toBe("63,6 %");
    await press("Dix chiffres");
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeInTheDocument();
    expect(sentence()).toBe("Les chiffres n’ont pas pu être chargés.");
    await press("Défis");
    await press("La case la plus foncée");
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });
});

describe("the lesson", () => {
  beforeEach(() => offerReading(digits));
  afterEach(() => offerReading(null));

  const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!; // the quiz answers in a p.see too, before the reading
  const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
  const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
    const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
    return quiz;
  };

  test("it opens on the lesson: four steps", () => {
    open("/");
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Quatre cases, deux lectures", "Le seuil change tout, l’exactitude trompe", "Dix chiffres, cent cases", "Un seuil, deux groupes",
    ]);
  });

  test("of the fifty-seven refusals fewer than half are justified, and the sentence to keep waits for the answer", async () => {
    open("/");
    const first = step("Quatre cases, deux lectures");
    expect(within(first).queryByText(/la même matrice répond à deux questions/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Au seuil 0,30, 28 des 44 défauts sont refusés/, "moins de 60 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 28 sur 57, soit 49,1 % : c’est la précision, lue en colonne/);
    expect(within(first).getByText(/la même matrice répond à deux questions/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/28/);
  });

  test("a model that never refuses beats the model’s accuracy, which a lower threshold lowers further while catching more", async () => {
    open("/");
    const second = step("Le seuil change tout, l’exactitude trompe");
    const quiz = await answer(second, /^Au seuil 0,30, le modèle donne 77,5 % de bonnes réponses/, "davantage");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 78,0 %, soit davantage.*Au seuil 0,1, il détecte 97,7 % des défauts avec 48,5 % d’exactitude/);
    expect(seen(second)).toHaveTextContent(/Au seuil 0,10 : 43 défauts détectés sur 44 \(97,7 %\), 102 bons clients refusés, exactitude 48,5 % contre 78,0 % en ne refusant jamais/);
  });

  test("the eight is the digit read least well, and it is taken for a three", async () => {
    open("/");
    const third = step("Dix chiffres, cent cases");
    const quiz = await answer(third, /^Quel chiffre ce modèle lit-il le moins bien/, "le 8");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Le 8 : 68,0 % de rappel, et 11 de ses images sont prises pour des 3\. Le mieux lu est le 1, à 96,0 %/);
    expect(seen(third)).toHaveTextContent(/^11 images de 8 sont prises pour des 3/);
  });

  test("one threshold refuses far more good clients in the group that defaults more", async () => {
    open("/");
    const fourth = step("Un seuil, deux groupes");
    const quiz = await answer(fourth, /^Au seuil 0,22 pour tous/, "le groupe A, qui fait le plus souvent défaut");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Le groupe A : 43,5 % de ses bons clients sont refusés, contre 16,6 % dans le groupe B/);
    expect(seen(fourth)).toHaveTextContent(/43,5 % contre 16,6 %/);
  });

  test("the closing questions tell why, from the course matrices", async () => {
    open("/");
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const second = within(check).getByText(/^Le réseau du cours a 81,8 % d’exactitude/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(second).getByRole("button", { name: "On ne sait pas : il laisse passer des défauts que l’exactitude ne montre pas" }));
    expect(within(second).getByRole("status")).toHaveTextContent(/Il ne détecte que 34,5 % des défauts/);
    const third = within(check).getByText(/^On retire le sexe des variables/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(third).getByRole("button", { name: "Non : ils se réduisent, d’autres variables en tiennent lieu" }));
    expect(within(third).getByRole("status")).toHaveTextContent(/l’écart passe de 6,3 à 3,3 points/);
  });
});
