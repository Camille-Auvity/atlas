import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import AnomalyDetection from "./AnomalyDetection";

afterEach(cleanup);

const open = () => render(<MemoryRouter><AnomalyDetection /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("anomaly detection: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Loin de ses voisins", "Une densité par point", "Le rapport aux voisins", "Choisir k", "Un facteur n’est pas un seuil",
    ]);
  });

  test("by the distance, none of the highest scores is a real anomaly, and the sentence to keep waits for the answer", async () => {
    open();
    const first = step("Loin de ses voisins");
    expect(within(first).queryByText(/le plus simple pour juger un point étrange/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Parmi les 10 scores les plus hauts, combien sont de vraies anomalies/, "presque aucune");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0 sur 10\./);
    expect(within(first).getByText(/le plus simple pour juger un point étrange/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Avec k = 10 : 0 sur 10 parmi les scores les plus hauts sont de vraies anomalies, AUC 0,90\./);
  });

  test("the centre of the tight cloud is about ten times denser than a point of the loose cloud", async () => {
    open();
    const second = step("Une densité par point");
    const quiz = await answer(second, /^La densité d’un point au centre du nuage serré/, "environ 10 fois plus haute");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 116 contre 12, soit 10 fois\./);
    expect(seen(second)).toHaveTextContent(/^Ce point : distance au 10ᵉ voisin 0,081, densité 11,7\.$/);
  });

  test("an anomaly near the tight cloud has a factor of about 3", async () => {
    open();
    const third = step("Le rapport aux voisins");
    const quiz = await answer(third, /^Le facteur d’une anomalie placée près du nuage serré/, "3");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 3,1 : ses voisins/);
    expect(seen(third)).toHaveTextContent(/^Densité 12,8, facteur local 3,12\. Un point bien moins dense que ses voisins\.$/);
  });

  test("with k = 5, fewer than half of the small group's anomalies are found; k = 20 finds all", async () => {
    open();
    const fourth = step("Choisir k");
    const quiz = await answer(fourth, /^Avec k = 5, parmi les 10 scores les plus hauts/, "moins de la moitié");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 4 sur 10\. Avec k = 20, 10 sur 10/);
    expect(seen(fourth)).toHaveTextContent(/^Avec k = 20 : 10 sur 10 parmi les scores les plus hauts sont de vraies anomalies, AUC 1,00\.$/);
  });

  test("a threshold at 1 flags almost every point; 2 fits the number of anomalies", async () => {
    open();
    const fifth = step("Un facteur n’est pas un seuil");
    expect(seen(fifth)).toHaveTextContent(/^LOF au-dessus de 1 : 178 alertes, 6 % justes, 100 % des anomalies retrouvées\.$/);
    const quiz = await answer(fifth, /^Combien de points ont un facteur au-dessus de 1/, "environ 170, presque tous");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 178 sur 210, pour 10 anomalies\./);
    expect(seen(fifth)).toHaveTextContent(/^LOF au-dessus de 2 : 11 alertes, 91 % justes, 100 % des anomalies retrouvées\.$/);
  });

  test("the self-check and the key takeaways are there, and the last step opens the workshop", async () => {
    open();
    expect(screen.getByText(/Vérifiez-vous/)).toBeInTheDocument();
    expect(document.querySelectorAll("ul.retain li")).toHaveLength(4);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
  });
});
