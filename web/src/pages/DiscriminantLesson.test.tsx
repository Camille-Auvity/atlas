import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Discriminant from "./Discriminant";

afterEach(cleanup);

const open = () => render(<MemoryRouter><Discriminant /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!; // the quiz answers in a p.see too, before the reading
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("discriminant analysis: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Chaque classe est un nuage", "Mesurer en unités du nuage", "Une courbe quand les formes diffèrent", "Trop peu de points pour QDA", "Des classes déséquilibrées",
    ]);
  });

  test("in the plane the ellipse at two standard deviations holds about 86 % of the points, and the sentence to keep waits for the answer", async () => {
    open();
    const first = step("Chaque classe est un nuage");
    expect(within(first).queryByText(/résume chaque classe par un centre/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Dans une dimension, l’intervalle à 2 écarts types/, "86 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 85 % des points de la seconde classe\./);
    expect(within(first).getByText(/résume chaque classe par un centre/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^À 2 écarts types : 83 % de la première classe et 85 % de la seconde sont dans leur ellipse\.$/);
  });

  test("measuring in units of the cloud lowers the error of the nearest centre from 16 % to 12 %", async () => {
    open();
    const second = step("Mesurer en unités du nuage");
    const quiz = await answer(second, /^Le centre le plus proche se trompe 16 % du temps/, "nettement plus faible");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 12 %\./);
    expect(seen(second)).toHaveTextContent(/^Règle choisie : 12 % d’erreur ; l’autre : 16 %\./);
  });

  test("a line is wrong about one time in three on a small cloud inside a large one; QDA, 18 %", async () => {
    open();
    const third = step("Une courbe quand les formes diffèrent");
    const quiz = await answer(third, /^Quelle erreur sur des points neufs pour LDA/, "≈ 33 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 31 %, contre 18 % pour QDA\./);
    expect(seen(third)).toHaveTextContent(/^QDA : 18 % d’erreur sur des points neufs\.$/);
  });

  test("with 6 points per class QDA is wrong more often than LDA", async () => {
    open();
    const fourth = step("Trop peu de points pour QDA");
    const quiz = await answer(fourth, /^Avec 6 points par classe, QDA se trompera/, "plus souvent");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 19 % pour QDA, 15 % pour LDA\./);
    expect(seen(fourth)).toHaveTextContent(/^LDA avec 6 points par classe : 15 % d’erreur en moyenne sur 30 tirages ; l’autre modèle : 19 %\.$/);
  });

  test("LDA set to 50 / 50 on a rare class is wrong more often than always answering the large class", async () => {
    open();
    const fifth = step("Des classes déséquilibrées");
    const quiz = await answer(fifth, /^Répondre toujours « grande classe » se trompe 10 %/, "plus souvent");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 13 % : à 50 \/ 50/);
    expect(seen(fifth)).toHaveTextContent(/^Probabilités estimées : 5 % d’erreur, et 64 % de la petite classe reconnue\./);
  });

  test("the questions that close the lesson are answered from the same data", async () => {
    open();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    for (const [question, option] of [
      [/^Deux classes ont à peu près la même forme/, "LDA : une seule covariance à estimer"],
      [/^Une classe représente 1 % des cas/, "Elle la rapproche de la classe rare : la classe fréquente garde plus de place"],
      [/^LDA et la régression logistique/, "LDA suppose des nuages gaussiens de même forme ; la logistique ne suppose rien sur la loi des variables"],
    ] as const) {
      const quiz = await answer(check, question, option);
      expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\./);
    }
  });
});
