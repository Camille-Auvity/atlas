import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import IsolationForest from "./IsolationForest";

afterEach(cleanup);

const open = () => render(<MemoryRouter><IsolationForest /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("isolation forest: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Isoler plutôt que décrire", "Du chemin au score", "Un arbre ne suffit pas", "Un petit échantillon par arbre", "Un score n’est pas une probabilité",
    ]);
  });

  test("the point at the centre takes about four times more cuts than the far point, and the sentence to keep waits for the answer", async () => {
    open();
    const first = step("Isoler plutôt que décrire");
    expect(within(first).queryByText(/une anomalie est un point que quelques coupes au hasard suffisent à isoler/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^En moyenne sur 100 arbres, isoler le point du centre demande/, "environ 4 fois plus de coupes");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 14,5 coupes contre 3,8, soit 3,8 fois plus\./);
    expect(within(first).getByText(/une anomalie est un point que quelques coupes au hasard suffisent à isoler/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Dans l’arbre n° 1, ce point finit seul dans la zone ambrée après 1 coupe ; en moyenne sur 100 arbres, 3,8\.$/);
  });

  test("a path as long as an average point's gives a score of 0.5", async () => {
    open();
    const second = step("Du chemin au score");
    const quiz = await answer(second, /^Un point isolé en moyenne en 10,2 coupes/, "0,5");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2\^\(−1\) = 0,5\./);
    expect(seen(second)).toHaveTextContent(/^Avec 1 arbre : un chemin moyen de 16,6, score 0,32\. Avec 100 : un chemin de 14,5, score 0,38\.$/);
  });

  test("with 3 trees of 16 points, about half of the anomalies are found; with 100, nearly all", async () => {
    open();
    const third = step("Un arbre ne suffit pas");
    const quiz = await answer(third, /^Avec 3 arbres, parmi les 15 scores les plus hauts/, "à peu près la moitié");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 6 sur 15\. Avec 100 arbres, 13 sur 15\.$/);
    expect(seen(third)).toHaveTextContent(/^Avec 3 arbres : 6 anomalies sur 15 parmi les scores les plus hauts, AUC 0,93\. Avec 100 : 13 sur 15, AUC 0,99\.$/);
  });

  test("with 256 points per tree, a tight group of 40 hides: 16 of them are found; with 16, all 40", async () => {
    open();
    const fourth = step("Un petit échantillon par arbre");
    const quiz = await answer(fourth, /^Avec 256 points par arbre, parmi les 40 scores/, "moins de la moitié");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 16 sur 40\. Avec 16 points par arbre, 40 sur 40/);
    expect(seen(fourth)).toHaveTextContent(/^16 points par arbre : 40 anomalies sur 40 parmi les scores les plus hauts, AUC 1,00\. Tous les cercles sont sur le groupe\.$/);
  });

  test("42 points are above 0.5 for 15 anomalies; a threshold at 0.6 gives 17 alerts, 88 % right", async () => {
    open();
    const fifth = step("Un score n’est pas une probabilité");
    const quiz = await answer(fifth, /^Combien de points ont un score au-dessus de 0,5/, "environ 40");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 42, pour 15 anomalies : 2,8 fois trop\./);
    expect(seen(fifth)).toHaveTextContent(/^score au-dessus de 0,6 : 17 alertes, 88 % justes, 100 % des anomalies retrouvées\.$/);
  });

  test("the questions that close the lesson are answered from the same data", async () => {
    open();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    for (const [question, option] of [
      [/^Vos transactions forment un grand nuage/, "Peu de points par arbre (quelques dizaines)"],
      [/^Vos clients forment une bande étroite/, "Les arbres ne voient plus assez de points pour juger la forme : des anomalies sont manquées"],
      [/^Vous ne savez pas combien de vos points/, "Choisir la part à signaler selon ce que l’équipe peut examiner"],
    ] as const) {
      const quiz = await answer(check, question, option);
      expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\./);
    }
    expect(within(check).getByText(/Parmi les scores les plus hauts, 1 anomalies sur 15 avec 8 points par arbre/)).toBeInTheDocument();
  });
});
