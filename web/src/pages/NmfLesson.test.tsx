import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Nmf from "./Nmf";

afterEach(cleanup);

const open = () => render(<MemoryRouter><Nmf /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("NMF: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Des images faites de parties", "Des mises à jour qui ne font que multiplier", "NMF contre PCA", "Combien de parties", "Un autre départ",
    ]);
  });

  test("the error falls to four components, the number of bars, and the sentence to keep waits", async () => {
    open();
    const first = step("Des images faites de parties");
    expect(within(first).queryByText(/chaque image est une somme de quelques parties/, { selector: "p.keep" })).not.toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Sur ces 4 images, la valeur d’un pixel va de 0 à 1,43, jamais en dessous/);
    const quiz = await answer(first, /^À partir de combien de composantes l’erreur/, "4");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 4 : l’erreur passe de 0,28 à 0,06 en y arrivant, puis ne baisse plus que de 0,003 jusqu’à 8/);
    expect(within(first).getByText(/chaque image est une somme de quelques parties/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Sur ces 8 images/);
  });

  test("after 20 updates the four components are already bars", async () => {
    open();
    const second = step("Des mises à jour qui ne font que multiplier");
    expect(seen(second)).toHaveTextContent(/^Après 2 mises à jour, 0 % des composantes sont une barre lisible/);
    const quiz = await answer(second, /^Après 20 mises à jour, les quatre composantes sont/, "déjà des barres lisibles");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 100 % sont des barres lisibles et l’erreur est tombée à 0,14\. Après 2 mises à jour, 0 % et 0,53\./);
    expect(seen(second)).toHaveTextContent(/^Chaque composante est une barre, lue proprement/);
  });

  test("PCA rebuilds a little better, and the comparison of the error waits for the answer", async () => {
    open();
    const third = step("NMF contre PCA");
    expect(seen(third)).toHaveTextContent(/^Avec 2 composantes, 0 % de celles de NMF se lisent comme une barre ; 25 % du poids de celles de PCA est négatif\.$/);
    const quiz = await answer(third, /^À 4 composantes, laquelle reconstruit le mieux/, "PCA");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. PCA : 0,060 d’erreur contre 0,062\..*34 % du poids de ses composantes est négatif, et aucune n’est une barre/);
    expect(seen(third)).toHaveTextContent(/^PCA reconstruit un peu mieux \(0,060 contre 0,062\)/);
  });

  test("eight components bring almost nothing over four", async () => {
    open();
    const fourth = step("Combien de parties");
    expect(seen(fourth)).toHaveTextContent(/^Passer à 2 composantes fait chuter l’erreur de 0,532 à 0,416/);
    const quiz = await answer(fourth, /^Avec 8 composantes au lieu de 4/, "ne baisse presque plus");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle ne baisse que de 0,003 \(0,062 puis 0,059\), et 50 % des composantes seulement sont lisibles/);
    expect(seen(fourth)).toHaveTextContent(/^L’erreur ne baisse presque plus \(0,060 puis 0,059\)/);
  });

  test("all six random starts find the four bars", async () => {
    open();
    const fifth = step("Un autre départ");
    expect(seen(fifth)).toHaveTextContent(/Erreur : 0,0616\.$/);
    const quiz = await answer(fifth, /^Avec 6 départs au hasard différents/, "tous");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 6 sur 6, à 0,0616–0,0617 d’erreur/);
    expect(seen(fifth)).toHaveTextContent(/Erreur : 0,0617\.$/);
  });

  test("the going-further table: factor analysis finds the true loadings, PCA inflates them", async () => {
    open();
    const more = document.querySelector("details.more") as HTMLElement;
    const rows = () => [...more.querySelectorAll("table tbody tr")].map((r) => [...r.querySelectorAll("td")].map((c) => c.textContent));
    expect(rows()[0]).toEqual(["0,900", "0,800", "0,700", "0,300"]);
    expect(rows()[1]).toEqual(rows()[0]);
    expect(rows()[2]).toEqual(["0,895", "0,861", "0,814", "0,442"]);
    expect(rows()[3]).toEqual(["0,190", "0,360", "0,510", "0,910"]);
    expect(more.querySelector(".formula")!.textContent).toMatch(/0,142/);
    await userEvent.setup().click(within(more).getByRole("button", { name: "0,9" }));
    expect(rows()[2][3]).toBe("0,912");
    expect(more.querySelector(".formula")!.textContent).toMatch(/0,012/);
  });

  test("the self-check, the takeaways and the last button are there", async () => {
    open();
    expect(screen.getByText(/Vérifiez-vous/)).toBeInTheDocument();
    expect(document.querySelectorAll("ul.retain li")).toHaveLength(4);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
  });
});
