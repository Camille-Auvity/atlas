import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Quantile from "./Quantile";

afterEach(cleanup);

const open = () => render(<MemoryRouter><Quantile /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!; // the quiz answers in a p.see too, before the reading
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("quantile regression: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Une perte qui penche", "Une droite par quantile", "Trois points aberrants", "Une bande qui suit le bruit", "Des droites qui se croisent",
    ]);
  });

  test("with τ = 0,9 the best height leaves 9 points out of 10 under it, and the sentence to keep waits for the answer", async () => {
    open();
    const first = step("Une perte qui penche");
    expect(within(first).queryByText(/la perte en V penche/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Avec τ = 0,9, un point au-dessus/, "9 points sur 10");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 90 % des points, à la hauteur/);
    expect(within(first).getByText(/la perte en V penche/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/pour τ = 90 %, est à .* : 90 % des points sont dessous\.$/);
  });

  test("the 90 % line is steeper than the median", async () => {
    open();
    const second = step("Une droite par quantile");
    const quiz = await answer(second, /^La droite de la médiane a une pente de/, "plus forte");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 1,03, contre 0,55/);
    expect(seen(second)).toHaveTextContent(/^Pour τ = 90 % : pente 1,03, 92 % des points dessous\. Les moindres carrés : pente 0,55\.$/);
  });

  test("three low points cut the least squares slope about in half, and the median hardly moves", async () => {
    open();
    const third = step("Trois points aberrants");
    const quiz = await answer(third, /^Sans ces points, la pente des moindres carrés est/, "à peu près moitié moindre");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,26\. La médiane, elle, passe de 0,55 à /);
    expect(seen(third)).toHaveTextContent(/^Moindres carrés : pente 0,26\. Médiane : pente /);
  });

  test("a constant-width band holds about 65 % of fresh points in the right third", async () => {
    open();
    const fourth = step("Une bande qui suit le bruit");
    const quiz = await answer(fourth, /^La bande de largeur constante tient 80 %/, "environ 65 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 65 %, et 98 % dans le tiers de gauche/);
    expect(seen(fourth)).toHaveTextContent(/^Tiers de gauche, du milieu, de droite : .* des points neufs dans la bande, pour 80 % visés\.$/);
  });

  test("with 20 points the 10 % and 90 % lines cross on the left, and 40 points keep them apart", async () => {
    open();
    const fifth = step("Des droites qui se croisent");
    const quiz = await answer(fifth, /^Avec 20 points, la droite à 90 %/, "elles se croisent à gauche");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Écart à gauche : −0,336, à droite : 3,086\./);
    expect(seen(fifth)).toHaveTextContent(/^Avec 40 points, l’écart est .* : les droites ne se croisent pas\.$/);
  });

  test("the questions that close the lesson are answered from the same data", async () => {
    open();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    for (const [question, option] of [[/^Vous voulez prévoir le prix/, "Régression quantile à τ = 0,9"], [/^Pour τ = 0,5, la perte en V/, "la moitié de l’erreur absolue : la médiane"], [/^Vous tracez les droites à 10 %/, "Ajouter des points, ou prendre des quantiles moins extrêmes"]] as [RegExp, string][]) {
      const quiz = await answer(check, question, option);
      expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\./);
    }
  });
});
