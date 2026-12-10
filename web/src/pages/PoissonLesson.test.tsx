import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Poisson from "./Poisson";

afterEach(cleanup);

const open = () => render(<MemoryRouter><Poisson /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!; // the quiz answers in a p.see too, before the reading
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string | RegExp) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("Poisson regression: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Un compte n’est pas une droite", "Un lien logarithmique", "La variance suit la moyenne", "Plus dispersés que Poisson", "Un taux, pas un compte",
    ]);
  });

  test("a line predicts a negative count at the left edge, and the sentence to keep waits for the answer", async () => {
    open();
    const first = step("Un compte n’est pas une droite");
    expect(within(first).queryByText(/un compte est un entier positif ou nul/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Au bord gauche du graphique/, "un compte négatif");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. −0,51 : une droite ne s’arrête pas à zéro/);
    expect(within(first).getByText(/un compte est un entier positif ou nul/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Une droite : −0,51 au bord gauche/);
  });

  test("a step of 0,5 multiplies the rate by about 2, whatever the place", async () => {
    open();
    const second = step("Un lien logarithmique");
    const quiz = await answer(second, /^La pente trouvée est b = 1,44/, "2,0");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. e\^\(1,44 × 0,5\) = 2,05/);
    expect(seen(second)).toHaveTextContent(/Le rapport est 2,05, le même partout\.$/);
  });

  test("the spread of counts is about 2 times larger on the right", async () => {
    open();
    const third = step("La variance suit la moyenne");
    const quiz = await answer(third, /^Sur 3 000 comptes neufs/, "environ 2 fois plus grand");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2,5 fois plus grand/);
    expect(seen(third)).toHaveTextContent(/^Part des comptes neufs dans la bande, de gauche à droite : 91 %, 95 %, 94 %\./);
  });

  test("overdispersed counts have a dispersion near 5, and the classic interval fails far too often", async () => {
    open();
    const fourth = step("Plus dispersés que Poisson");
    const quiz = await answer(fourth, /^Sur ces comptes plus variables que leur moyenne/, "environ 5");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 4,6 : les comptes varient 4,6 fois plus que leur moyenne\. L’intervalle classique \(± 0,35\) contient la vraie pente 70 % du temps/);
    expect(seen(fourth)).toHaveTextContent(/^Intervalle corrigé : 0,96 ± 0,74\. Sur 200 échantillons, il contient la vraie pente \(1,30\) 94 % du temps\.$/);
  });

  test("ignoring the observation times makes the slope much steeper, and answering turns the offset on", async () => {
    open();
    const fifth = step("Un taux, pas un compte");
    const quiz = await answer(fifth, /^Sans tenir compte des durées/, "beaucoup plus forte");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2,07, contre une vraie pente de 1,30/);
    expect(seen(fifth)).toHaveTextContent(/^Avec la durée en décalage : pente 1,20, pour une vraie pente de 1,30\.$/);
  });

  test("the questions that close the lesson are answered from the same data", async () => {
    open();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    for (const [question, option] of [[/^Vous modélisez le nombre de pannes/, "Poisson : un compte, une moyenne positive"], [/^La pente d’une régression de Poisson est b = 1,44/, /^Chaque unité de x multiplie le taux par 4,2/], [/^La dispersion de vos comptes est 4/, "Je les élargis (quasi-Poisson, ou loi binomiale négative)"]] as [RegExp, string | RegExp][]) {
      const quiz = await answer(check, question, option);
      expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\./);
    }
  });
});
