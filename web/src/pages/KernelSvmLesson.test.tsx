import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import KernelSvm from "./KernelSvm";

afterEach(cleanup);

const open = () => render(<MemoryRouter><KernelSvm /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("kernel SVM: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Quand une droite ne suffit pas", "Un noyau, ce sont des colonnes de plus", "La ressemblance plutôt que la position", "C et γ se règlent ensemble", "Des colonnes à la même échelle",
    ]);
  });

  test("a line on crossed corners errs about a quarter of the time, a Gaussian kernel hardly ever, and the sentence to keep waits", async () => {
    open();
    const first = step("Quand une droite ne suffit pas");
    expect(within(first).queryByText(/ne sait tracer qu’une frontière droite/, { selector: "p.keep" })).not.toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Noyau linéaire : 28,3 % d’erreur sur de nouveaux points, 108 vecteurs de support\.$/);
    const quiz = await answer(first, /^Avec le noyau linéaire, l’erreur sur de nouveaux points/, "25 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 28,3 % : la meilleure droite, avec 108 vecteurs de support sur 120\. Un noyau gaussien ramène l’erreur à 0,6 %\./);
    expect(within(first).getByText(/ne sait tracer qu’une frontière droite/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Noyau gaussien : 0,6 % d’erreur sur de nouveaux points, 14 vecteurs de support\.$/);
  });

  test("a polynomial kernel of degree 5 on 10 columns stands for 3 003 columns, and the going-further table adds up to the kernel", async () => {
    open();
    const second = step("Un noyau, ce sont des colonnes de plus");
    expect(seen(second)).toHaveTextContent(/^Degré 2 : 6 colonnes pour 2 d’origine, et leur produit s’additionne à 2,341, le noyau de A et B\.$/);
    const quiz = await answer(second, /^Avec 10 colonnes d’origine/, "environ 3 000");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 3 003 colonnes/);
    expect(seen(second)).toHaveTextContent(/^Degré 3 : 10 colonnes pour 2 d’origine, et leur produit s’additionne à 3,582/);
    const table = document.querySelector("details.more table")!;
    const rows = [...table.querySelectorAll("tbody tr")].map((r) => [...r.querySelectorAll("td")].map((c) => c.textContent!));
    // The column-by-column product adds up to the kernel computed directly.
    expect(rows[2].at(-1)).toBe("2,341");
    expect(rows[3].at(-1)).toBe("2,341");
  });

  test("two points 0.2 apart look alike the same everywhere for the Gaussian kernel, not for the linear one", async () => {
    open();
    const third = step("La ressemblance plutôt que la position");
    expect(seen(third)).toHaveTextContent(/dépend aussi de l’endroit : 0,93 près du coin, 0,99 loin du coin/);
    const quiz = await answer(third, /^Deux points à 0,2 l’un de l’autre/, "pareil où qu’ils soient");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,89 près du coin, 0,89 loin du coin/);
    expect(seen(third)).toHaveTextContent(/^Ici la ressemblance ne dépend que de la distance : 0,89 près du coin, 0,89 loin du coin, la même\. Colonnes du noyau : une infinité\.$/);
  });

  test("the pair that validation keeps does about 20 % worse than the best of the grid, and answering moves to that pair", async () => {
    open();
    const fourth = step("C et γ se règlent ensemble");
    expect(seen(fourth)).toHaveTextContent(/^Loin du meilleur de la grille/);
    const quiz = await answer(fourth, /^Sur de nouveaux points, le couple que la validation retient/, "environ 20 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 3,7 % contre 3,1 % pour le meilleur, soit 17 % de plus/);
    expect(seen(fourth)).toHaveTextContent(/^Le couple que la validation retient : 0 % d’erreur de validation, 3,7 % sur de nouveaux points\./);
  });

  test("columns on the same scale cut the error about five times", async () => {
    open();
    const fifth = step("Des colonnes à la même échelle");
    expect(seen(fifth)).toHaveTextContent(/^Colonnes telles quelles : 21,4 % d’erreur sur de nouveaux points, 88 vecteurs de support\.$/);
    const quiz = await answer(fifth, /^Mettre les colonnes à la même échelle/, "environ 5 fois moins");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 21,4 % contre 4,1 %, soit 5 fois moins\./);
    expect(seen(fifth)).toHaveTextContent(/^Colonnes à la même échelle : 4,1 % d’erreur sur de nouveaux points, 22 vecteurs de support\.$/);
  });

  test("the self-check and the key takeaways are there, and the last step opens the workshop", async () => {
    open();
    expect(screen.getByText(/Vérifiez-vous/)).toBeInTheDocument();
    expect(document.querySelectorAll("ul.retain li")).toHaveLength(4);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
  });
});
