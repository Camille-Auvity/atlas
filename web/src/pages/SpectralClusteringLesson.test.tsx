import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import SpectralClustering from "./SpectralClustering";

afterEach(cleanup);

const open = () => render(<MemoryRouter><SpectralClustering /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("spectral clustering: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Des groupes qui ne sont pas des boules", "Un graphe de voisins", "Les valeurs propres comptent les morceaux", "k-means, mais sur les vecteurs propres", "Trop peu, ou trop de voisins",
    ]);
  });

  test("k-means groups balls but only two thirds of a disk in a ring, and the sentence to keep waits", async () => {
    open();
    const first = step("Des groupes qui ne sont pas des boules");
    expect(within(first).queryByText(/k-means range un point dans le groupe dont le centre est le plus proche/, { selector: "p.keep" })).not.toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Sur trois boules, k-means regroupe bien 100 % des points\.$/);
    const quiz = await answer(first, /^Sur le disque et l’anneau, k-means regroupe bien/, "environ les deux tiers");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 63 % : il coupe l’ensemble par une droite.*Sur deux croissants, 69 %\./);
    expect(within(first).getByText(/k-means range un point dans le groupe dont le centre est le plus proche/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Sur un disque dans un anneau, k-means regroupe bien 63 % des points\.$/);
  });

  test("with 10 neighbours no weight links the disk to the ring, and the graph has one piece per group", async () => {
    open();
    const second = step("Un graphe de voisins");
    expect(seen(second)).toHaveTextContent(/^Avec 3 voisins, le graphe se défait en 12 morceaux, pour 2 groupes/);
    const quiz = await answer(second, /^Avec 10 voisins, quelle part du poids du graphe relie le disque à l’anneau/, "aucune");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Aucune : le disque est isolé de l’anneau.*Le graphe forme 2 morceaux, un par groupe\./);
    expect(seen(second)).toHaveTextContent(/^Avec 10 voisins, le graphe forme exactement 2 morceaux, un par groupe/);
  });

  test("three round groups leave three almost null eigenvalues", async () => {
    open();
    const third = step("Les valeurs propres comptent les morceaux");
    expect(seen(third)).toHaveTextContent(/^2 valeurs propres sont presque nulles : autant que de groupes \(2\)/);
    const quiz = await answer(third, /^Sur trois groupes ronds bien séparés, combien de valeurs propres/, "3");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 3, comme le graphe a de morceaux \(3\) : la suivante vaut 0,066/);
    expect(seen(third)).toHaveTextContent(/^3 valeurs propres sont presque nulles, et le plus grand saut vient juste après : 3 groupes, comme il y en a\.$/);
  });

  test("k-means on the eigenvectors finds the disk and the ring", async () => {
    open();
    const fourth = step("k-means, mais sur les vecteurs propres");
    expect(seen(fourth)).toHaveTextContent(/^k-means sur les points regroupe bien 63 % d’entre eux\.$/);
    const quiz = await answer(fourth, /^Sur le disque et l’anneau, le clustering spectral regroupe bien/, "tous les points");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 100 % : la même méthode que k-means, qui réussissait à 63 %/);
    expect(seen(fourth)).toHaveTextContent(/^Le graphe retrouve 100 % des points, k-means 63 %/);
  });

  test("with 40 neighbours bridges mingle the groups, with 3 the graph is in crumbs", async () => {
    open();
    const fifth = step("Trop peu, ou trop de voisins");
    expect(seen(fifth)).toHaveTextContent(/^Le graphe retrouve 100 % des points/);
    const quiz = await answer(fifth, /^Avec 40 voisins, le clustering spectral regroupe bien/, "à peine plus de la moitié");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 58 % : 4,4 % du poids relie maintenant le disque à l’anneau\. Avec 3 voisins.*12 morceaux et 59 % seulement/);
    expect(seen(fifth)).toHaveTextContent(/^58 % seulement \(k-means : 63 %\) : avec 40 voisins, des liens traversent/);
  });

  test("the going-further example: the sign of the second eigenvector cuts through the weak link", async () => {
    open();
    const more = document.querySelector("details.more") as HTMLElement;
    const rows = () => [...more.querySelectorAll("table tbody tr")].map((r) => [...r.querySelectorAll("td")].map((c) => c.textContent));
    expect(rows()[0]).toEqual(["1,00", "1,20", "1,20", "1,00"]);
    expect(rows()[1]).toEqual(["−0,522", "−0,477", "0,477", "0,522"]);
    expect(rows()[2]).toEqual(["−", "−", "+", "+"]);
    // The normalised cut is the same computed and by hand: 2w / (2 + w) = 0.4 / 2.2.
    expect(more.querySelector(".formula")!.textContent).toMatch(/0,182.*0,182/);
    await userEvent.setup().click(within(more).getByRole("button", { name: "1,00" }));
    expect(more.querySelector(".formula")!.textContent).toMatch(/0,667.*0,667/);
  });

  test("the self-check, the takeaways and the last button are there", async () => {
    open();
    expect(screen.getByText(/Vérifiez-vous/)).toBeInTheDocument();
    expect(document.querySelectorAll("ul.retain li")).toHaveLength(4);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
  });
});
