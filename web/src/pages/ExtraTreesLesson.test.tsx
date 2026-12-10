import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import ExtraTrees from "./ExtraTrees";

afterEach(cleanup);

const open = () => render(<MemoryRouter><ExtraTrees /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!; // the quiz answers in a p.see too, before the reading
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("extra-trees: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Une coupe tirée au sort", "Une moyenne qui rattrape", "Des feuilles trop petites", "Des colonnes de hasard", "Contre la forêt aléatoire",
    ]);
  });

  test("drawing the cuts compares nine times fewer of them, and the sentence to keep waits for the answer", async () => {
    open();
    const first = step("Une coupe tirée au sort");
    expect(within(first).queryByText(/une forêt aléatoire cherche, à chaque nœud/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Pour faire pousser 100 arbres, la forêt compare 74229 coupes/, "environ 9 fois moins");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 8205, soit 9,0 fois moins\./);
    expect(within(first).getByText(/une forêt aléatoire cherche, à chaque nœud/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Extra-trees : 83 feuilles par arbre, 8205 coupes comparées pour 100 arbres\./);
  });

  test("the average of 100 trees is clearly better than one tree, but far from zero", async () => {
    open();
    const second = step("Une moyenne qui rattrape");
    const quiz = await answer(second, /^Un arbre seul se trompe en moyenne 30 %/, "nettement moins, mais pas près de zéro");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 23 %\./);
    expect(seen(second)).toHaveTextContent(/^Avec 100 arbres : 22,5 % d’erreur sur des clients neufs\. Un arbre seul se trompe 30,0 % en moyenne\.$/);
  });

  test("a leaf of at least 3 observations lowers the error from 23 % to 15 %", async () => {
    open();
    const third = step("Des feuilles trop petites");
    const quiz = await answer(third, /^Avec des feuilles d’au moins 3 observations/, "plus faible");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 15 %, avec 29 feuilles par arbre\./);
    expect(seen(third)).toHaveTextContent(/^Feuilles d’au moins 3 : 29 feuilles par arbre, 15,3 % d’erreur\./);
  });

  test("drawing all four features lowers the error with two random columns from 25 % to 20 %", async () => {
    open();
    const fourth = step("Des colonnes de hasard");
    const quiz = await answer(fourth, /^Avec une variable tirée à chaque nœud, l’erreur est 25 %/, "plus faible");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 20 %\./);
    expect(seen(fourth)).toHaveTextContent(/^4 variables tirées : 19,5 % d’erreur avec les colonnes de hasard, 22,0 % sans elles\. Les colonnes de hasard ne gênent plus/);
  });

  test("with leaves of at least 3, extra-trees do about as well as the forest, with 25 times fewer cuts", async () => {
    open();
    const fifth = step("Contre la forêt aléatoire");
    const quiz = await answer(fifth, /^Les extra-trees, comparées à la forêt aléatoire/, "à peu près autant");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 15 % contre 16 %, avec 25 fois moins de coupes comparées\./);
    expect(seen(fifth)).toHaveTextContent(/^Extra-trees : 15,3 % d’erreur, 2843 coupes comparées\. L’autre recette : 16,0 % et 71068\.$/);
  });

  test("the questions that close the lesson are answered from the same data", async () => {
    open();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    for (const [question, option] of [
      [/^Vous voulez une forêt vite apprise/, "Tirer les coupes au hasard (extra-trees)"],
      [/^Vos extra-trees poussent jusqu’à des feuilles/, "Fixer un minimum de quelques observations par feuille"],
      [/^Vos données ont beaucoup de colonnes/, "Tirer plus de variables à chaque nœud"],
    ] as const) {
      const quiz = await answer(check, question, option);
      expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\./);
    }
  });
});
