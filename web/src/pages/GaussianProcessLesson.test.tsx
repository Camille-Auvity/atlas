import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import GaussianProcess from "./GaussianProcess";

afterEach(cleanup);

const open = () => render(<MemoryRouter><GaussianProcess /></MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("Gaussian process: the lesson", () => {
  test("it opens on the lesson: five steps", () => {
    open();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Des courbes, pas une courbe", "Conditionner sur les points", "Ce que l’on ignore se voit", "Les réglages se lisent dans les points", "Une bande à croire",
    ]);
  });

  test("halving the reach doubles how often a curve drawn turns round, and the sentence to keep waits", async () => {
    open();
    const first = step("Des courbes, pas une courbe");
    expect(within(first).queryByText(/avant tout point, le processus est une loi sur les courbes/, { selector: "p.keep" })).not.toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Portée 0,8 : 4,1 changements de sens en moyenne/);
    const quiz = await answer(first, /^Avec une portée de 0,4 au lieu de 0,8/, "environ 2 fois plus souvent");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 8,5 changements de sens en moyenne contre 4,1, soit 2,1 fois plus/);
    expect(within(first).getByText(/avant tout point, le processus est une loi sur les courbes/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Portée 0,4 : 8,5 changements de sens/);
  });

  test("on a point seen the uncertainty falls to a fifth of the prior's", async () => {
    open();
    const second = step("Conditionner sur les points");
    expect(seen(second)).toHaveTextContent(/^Aucun point vu/);
    const quiz = await answer(second, /^Sur un point observé, l’incertitude/, "environ le cinquième");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,22 contre 1,02, soit 5 fois moins\./);
    expect(seen(second)).toHaveTextContent(/^Sur un point vu, l’incertitude tombe à 0,22 ; dans le trou elle remonte à 0,48 ; au-delà des points elle revient à 0,94/);
  });

  test("in the middle of the gap the uncertainty is about half of the prior's", async () => {
    open();
    const third = step("Ce que l’on ignore se voit");
    expect(seen(third)).toHaveTextContent(/^En x = 0,74 : la courbe vaut 0,30, avec une incertitude de 0,22\.$/);
    const quiz = await answer(third, /^Au milieu du trou \(x = 2,75\)/, "environ la moitié");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,48 contre 1,02, soit 47 %/);
    expect(seen(third)).toHaveTextContent(/^En x = 2,75 : la courbe vaut −0,99, avec une incertitude de 0,48\.$/);
  });

  test("the pair the evidence keeps holds 96 % of new points in its band, the nearest to the true curve only 77 %", async () => {
    open();
    const fourth = step("Les réglages se lisent dans les points");
    expect(seen(fourth)).toHaveTextContent(/^La bande est trop étroite : 78 %/);
    const quiz = await answer(fourth, /^Sur de nouveaux points, la bande de 95 %/, "environ 95 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 96 % : le couple retenu \(ℓ = 0,8, bruit 0,2\).*n’en contient que 77 %/);
    expect(seen(fourth)).toHaveTextContent(/^Le couple de plus forte vraisemblance, trouvé sans aucun point de validation : 0,15 de la vraie courbe, et 96 % des nouveaux points dans la bande\.$/);
  });

  test("a noise assumed of 0.01 leaves 4 % of new points inside the band", async () => {
    open();
    const fifth = step("Une bande à croire");
    expect(seen(fifth)).toHaveTextContent(/^Bruit supposé 0,20 : 96 % des nouveaux points dans la bande, à 0,15 de la vraie courbe\.$/);
    const quiz = await answer(fifth, /^Avec un bruit supposé de 0,01/, "à peine 5 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 4 % : la bande est si fine/);
    expect(seen(fifth)).toHaveTextContent(/^Bruit supposé 0,01 : 4 % des nouveaux points dans la bande, à 1,07 de la vraie courbe\.$/);
  });

  test("the going-further table adds up to the mean, and the self-check, the takeaways and the last button are there", async () => {
    open();
    const table = document.querySelector("details.more table")!;
    const rows = [...table.querySelectorAll("tbody tr")].map((r) => [...r.querySelectorAll("td")].map((c) => Number(c.textContent!.replace(",", ".").replace("−", "-"))));
    expect(rows[4][0] + rows[4][1]).toBeCloseTo(0.0, 0);
    expect(screen.getByText(/Vérifiez-vous/)).toBeInTheDocument();
    expect(document.querySelectorAll("ul.retain li")).toHaveLength(4);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
  });
});
