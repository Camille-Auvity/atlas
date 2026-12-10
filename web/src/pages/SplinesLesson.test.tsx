import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Splines from "./Splines";

afterEach(cleanup);

const open = () => render(<MemoryRouter><Splines /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!; // the quiz answers in a p.see too, before the reading
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("polynomials and splines: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Une droite ne suffit pas", "Trop de coefficients", "Des morceaux de cubiques raccordés", "Au-delà des points", "Combien de coefficients ?",
    ]);
  });

  test("four coefficients bring the error about five times down, and the sentence to keep waits for the answer", async () => {
    open();
    const first = step("Une droite ne suffit pas");
    expect(within(first).queryByText(/un polynôme reste une régression linéaire/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^La droite a une erreur de/, "environ 5 fois plus basse");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle tombe à /);
    expect(within(first).getByText(/un polynôme reste une régression linéaire/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/4 coefficients, un polynôme de degré 3/);
  });

  test("20 coefficients fit the points and fail on new ones", async () => {
    open();
    const second = step("Trop de coefficients");
    const quiz = await answer(second, /^Avec 6 coefficients, l’erreur sur des points neufs est/, "plus de dix fois plus haute");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle monte à .* plus : le polynôme passe près de chaque point/);
    expect(seen(second)).toHaveTextContent(/^20 coefficients : /);
  });

  test("with the same 16 coefficients a cubic spline does far better than a polynomial", async () => {
    open();
    const third = step("Des morceaux de cubiques raccordés");
    const quiz = await answer(third, /^À 16 coefficients, le polynôme fait/, "plus de 10 fois moins");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/avec 12 nœuds placés là où sont les points/);
    expect(seen(third)).toHaveTextContent(/^spline cubique à 16 coefficients : .* avec 12 nœuds\.$/);
  });

  test("beyond the points the natural spline is the nearest to the true curve, and answering shows it", async () => {
    open();
    const fourth = step("Au-delà des points");
    const quiz = await answer(fourth, /^En x = 0,9, la vraie courbe vaut/, "spline naturelle");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Écarts en x = 0,9 : polynôme .* ; spline cubique .* ; spline naturelle /);
    expect(seen(fourth)).toHaveTextContent(/^spline naturelle : /);
  });

  test("the error of a natural spline on new points is lowest with few coefficients", async () => {
    open();
    const fifth = step("Combien de coefficients ?");
    const quiz = await answer(fifth, /^Pour la spline naturelle, l’erreur sur des points neufs est la plus basse avec/, "autour de 4 coefficients");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Le minimum est .*, à 4 coefficients/);
    expect(within(fifth).getByText(/on choisit le nombre de coefficients sur des points que la courbe n’a pas vus/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the questions that close the lesson are answered from the same data", async () => {
    open();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    for (const [question, option] of [[/^Vous ajustez un polynôme de degré 3/, "Oui : elle est linéaire en ses coefficients"], [/^Vous passez d’un polynôme de 10 à un polynôme de 16/, "ne peut pas monter"], [/^Au-delà de son dernier nœud/, "Elle continue en ligne droite"]] as const) {
      const quiz = await answer(check, question, option);
      expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\./);
    }
  });
});
