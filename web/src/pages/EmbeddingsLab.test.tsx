import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import Embeddings from "./Embeddings";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Embeddings /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const quizOf = (re: RegExp) => screen.getByText(re).closest(".quiz") as HTMLElement;
const answer = async (quiz: HTMLElement, name: string) => userEvent.setup().click(within(quiz).getByRole("button", { name }));

const NEAREST = "Mot le plus proche";
const FAMILY = "Mots près de leur famille";
const FOUND = "Mot trouvé";

describe("word embeddings: the workshop", () => {
  test("a word is described by its neighbours, counted raw or weighed", async () => {
    open();
    expect(stat(NEAREST)).toBe("princesse");
    expect(screen.getByRole("img", { name: /mots qui se tiennent près de « reine »/ })).toBeInTheDocument();
    await press("chat");
    expect(stat(NEAREST)).toBe("chien");
    await press("reine");
    await press("PPMI");
    set("Combien de mots de chaque côté ?", 1);
    expect(stat(NEAREST)).toBe("roi");
    expect(screen.getByRole("list", { name: "Quelques phrases du corpus" }).children.length).toBe(4);
  });

  test("the words are watched joining their family, pass after pass", async () => {
    open();
    await press("Des coordonnées apprises");
    expect(stat(FAMILY)).toBe("16 sur 16");
    await press("Réinitialiser");
    expect(stat(FAMILY)).toBe("3 sur 16");
    expect(screen.getByText("Passages : 0 sur 30")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /seize mots placés/ })).toBeInTheDocument();
  });

  test("an analogy is computed with the vectors, and fails with two coordinates", async () => {
    open();
    await press("Calculer avec des mots");
    expect(stat(FOUND)).toBe("reine");
    expect(stat("Analogies justes")).toBe("8 sur 8");
    await press("prince − garçon + fille");
    expect(stat(FOUND)).toBe("princesse");
    await press("2");
    expect(stat("Analogies justes")).not.toBe("8 sur 8");
  });
});

describe("word embeddings: the challenges", () => {
  test("each broken set of vectors is repaired by its own setting", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Les réponses" })).getAllByRole("listitem")).toHaveLength(16);
    await press("Pondérer par PPMI");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("Une fenêtre de 2 mots");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("La longueur trompe");
    await press("Cinq fois plus de phrases");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("Comparer les angles");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("Trop à l’étroit");
    expect(within(screen.getByRole("list", { name: "Les réponses" })).getAllByRole("listitem")).toHaveLength(8);
    await press("Huit coordonnées");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  });
});

describe("word embeddings: a lesson and a memo", () => {
  test("the lesson opens on six steps and a seventh that leads to the workshop", () => {
    open("/");
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Connaître un mot par ses fréquentations", "Peser les comptes", "Des coordonnées apprises", "Calculer avec des mots", "La place compte",
      "L’angle plutôt que la distance", "Et si on casse les réglages ?",
    ]);
  });

  test("with raw counts, the words with the most alike counts to « reine » are « princesse »’s, cosine 0,96", async () => {
    open("/");
    const quiz = quizOf(/^Avec les comptes bruts, quel mot a les comptes les plus ressemblants/);
    await answer(quiz, "princesse");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. « reine » se trouve dans 40 phrases, avec surtout « une » \(40\), « semble » \(12\), « fière » \(8\)\. Les comptes de « princesse » pointent presque dans la même direction : cosinus 0,96\./);
  });

  test("raw counts put « une » first, PPMI puts « règne » first, and the sentence to keep waits for the answer", async () => {
    open("/");
    expect(screen.queryByText(/les mots de tout le monde dominent les comptes bruts/)).not.toBeInTheDocument();
    const quiz = quizOf(/^Avec les comptes bruts, quel mot revient le plus souvent près de/);
    await answer(quiz, "une");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. « une » \(40 fois\), un mot de tout le monde\. Pondérés par la PPMI, c’est « règne » qui passe en tête \(2,80\)/);
    expect(screen.getByText(/les mots de tout le monde dominent les comptes bruts/)).toBeInTheDocument();
  });

  test("all sixteen words are near their family from the third pass, the loss going from 4,16 to 2,02", async () => {
    open("/");
    const quiz = quizOf(/^À partir de quel passage les seize mots/);
    await answer(quiz, "le passage 3");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Au passage 0, 3 mots sur 16 ; au passage 2, 15 ; au passage 3, 16\. La perte passe de 4,16 à 2,02, puis 1,75 au passage 30/);
    expect(screen.getByText("passages", { selector: "span" }).textContent).toContain("3");
  });

  test("« roi − homme + femme » lands on « reine », and two coordinates solve 3 analogies of 8", async () => {
    open("/");
    const calculation = quizOf(/^Sur quel mot tombe le calcul/);
    await answer(calculation, "reine");
    expect(within(calculation).getByRole("status")).toHaveTextContent(/^Exact\. Sur « reine », à un cosinus de \d,\d\d du résultat ; derrière viennent « princesse », « fille »\./);
    const room = quizOf(/^Avec 2 coordonnées par mot au lieu de 8/);
    await answer(room, "3 sur 8");
    expect(within(room).getByRole("status")).toHaveTextContent(/^Exact\. 3 sur 8 avec 2 coordonnées, 4 avec 4, 8 avec 8\./);
  });

  test("by distance none of the three rare words finds its family, by the angle all three do", async () => {
    open("/");
    const quiz = quizOf(/^Comparés par la distance entre leurs comptes, combien de ces trois mots rares/);
    await answer(quiz, "aucun");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. aucun : prince → citron, chèvre → prince, citron → prince\. Cinq fois plus de phrases n’y change rien \(0 sur 3\)\. Par l’angle : prince → roi, chèvre → vache, citron → melon, 3 sur 3\./);
  });

  test("going further works a PPMI by hand and says the course only announces the subject", async () => {
    open("/");
    await userEvent.click(screen.getByText("L’idée en mots simples, la formule en direct, la PPMI à la main et les pièges"));
    const table = screen.getByRole("table", { name: "Une PPMI à la main" });
    const rows = within(table).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));
    expect(rows).toEqual([
      ["une", "40 × 200 / 1 000 = 8", "32", "log₂(32 / 8) = 2"],
      ["règne", "40 × 25 / 1 000 = 1", "8", "log₂(8 / 1) = 3"],
      ["dort", "40 × 100 / 1 000 = 4", "2", "moins que le hasard : 0"],
    ]);
  });

  test("the memo gives the formula, the pitfalls and the way on, and says the course only announces the subject", () => {
    open("/?moment=memo");
    for (const h of ["En une phrase", "La formule", "Ce qui peut mal tourner"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/attention", "/acp", "/reseaux-convolutifs"]));
    expect(screen.getByText(/annonce les plongements pour la séance 7/)).toBeInTheDocument();
  });
});
