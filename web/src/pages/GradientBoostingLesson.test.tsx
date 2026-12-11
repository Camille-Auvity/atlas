import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import GradientBoosting from "./GradientBoosting";

afterEach(cleanup);

const open = () => render(<MemoryRouter><GradientBoosting /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("gradient boosting: the lesson", () => {
  test("it opens on the lesson: four steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Le reste est une pente", "Changer de perte", "Un petit pas demande beaucoup d’arbres", "S’arrêter sur la validation",
    ]);
  });

  test("under the squared loss the wildest point pulls about 13 times harder than a typical one, and the sentence to keep waits", async () => {
    open();
    const first = step("Le reste est une pente");
    expect(within(first).queryByText(/chaque arbre est ajusté à l’opposé de la pente de la perte/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Avec la perte au carré, le point le plus aberrant tire/, "environ 10 fois plus fort");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 3,04 contre 0,23, soit 13 fois/);
    expect(within(first).getByText(/chaque arbre est ajusté à l’opposé de la pente de la perte/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Perte au carré : le point le plus aberrant tire de 3,04, un point typique de 0,23\.$/);
  });

  test("the absolute loss ends about 14 times closer to the true curve", async () => {
    open();
    const second = step("Changer de perte");
    const quiz = await answer(second, /^La perte absolue, comparée à la perte au carré/, "environ dix fois moins");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,035 contre 0,498, soit 14 fois moins\./);
    expect(seen(second)).toHaveTextContent(/^Perte absolue : distance 0,035 à la vraie courbe, contre 0,041 sans points aberrants\.$/);
  });

  test("a step ten times smaller takes about fourteen times more trees", async () => {
    open();
    const third = step("Un petit pas demande beaucoup d’arbres");
    expect(seen(third)).toHaveTextContent(/^Avec η = 0,30 : le meilleur point est à 7 arbres, erreur de validation 0,110\.$/);
    const quiz = await answer(third, /^Passer d’un pas de 0,3 à un pas de 0,03/, "environ 10 fois plus");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 7 arbres contre 101, soit 14 fois plus\./);
    expect(seen(third)).toHaveTextContent(/^Avec η = 0,03 : le meilleur point est à 101 arbres, erreur de validation 0,112\.$/);
  });

  test("with no early stop, 300 trees cost about half as much again; a patience of 20 keeps 45", async () => {
    open();
    const fourth = step("S’arrêter sur la validation");
    expect(seen(fourth)).toHaveTextContent(/^Jamais : 300 arbres gardés, erreur 0,160 sur de nouveaux points\.$/);
    const quiz = await answer(fourth, /^Sans arrêt anticipé \(300 arbres\)/, "environ 50 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,160 contre 0,111, soit 44 % de plus\./);
    expect(seen(fourth)).toHaveTextContent(/^Après 20 arbres sans progrès : 45 arbres gardés, erreur 0,118 sur de nouveaux points\.$/);
  });

  test("the self-check and the key takeaways are there, and the last step opens the workshop", async () => {
    open();
    expect(screen.getByText(/Vérifiez-vous/)).toBeInTheDocument();
    expect(document.querySelectorAll("ul.retain li")).toHaveLength(4);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
  });
});
