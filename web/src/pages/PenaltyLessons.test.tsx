import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import ElasticNet from "./ElasticNet";
import Lasso from "./Lasso";
import Ridge from "./Ridge";

afterEach(cleanup);

const open = (page: React.JSX.Element, route = "/") => render(<MemoryRouter initialEntries={[route]}>{page}</MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!; // the quiz answers in a p.see too, before the reading
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const titles = () => [...document.querySelectorAll(".lstep h3")].map((h) => h.textContent);
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("Ridge: the lesson", () => {
  test("it opens on the lesson: four steps, with a picture from the first one", () => {
    open(<Ridge />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Neuf coefficients pour quatorze points", "Une facture sur la taille des coefficients", "Le bon λ n’est ni zéro ni énorme",
      "Un point aberrant, que la pénalité ne répare pas",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("without a penalty the test error is four times the training error, and the sentence to keep waits for the answer", async () => {
    open(<Ridge />);
    const first = step("Neuf coefficients pour quatorze points");
    expect(within(first).queryByText(/sans pénalité, un modèle assez souple épouse le bruit/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Sans pénalité, l’erreur d’entraînement vaut 0,058/, "beaucoup plus grande (plus du double)");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,236, soit 4,1 fois plus.*coefficient qui atteint 36,6/);
    expect(within(first).getByText(/sans pénalité, un modèle assez souple épouse le bruit/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/λ = 1,0e-5 : erreur d’entraînement 0,058, erreur test 0,236, plus grand coefficient 36,58/);
  });

  test("a raised λ shrinks the coefficients without zeroing any, and the best λ is in between", async () => {
    open(<Ridge />);
    const second = step("Une facture sur la taille des coefficients");
    const quiz = await answer(second, /^On monte λ de presque rien à 5,2e-1/, "se resserrent aussi, sans qu’aucun s’annule");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0 coefficient nul sur 9/);
    expect(seen(second)).toHaveTextContent(/plus grand coefficient 1,25, 0 coefficient nul sur 9/);

    const third = step("Le bon λ n’est ni zéro ni énorme");
    const best = await answer(third, /^Quel λ donne la plus basse erreur sur les points de test/, "une valeur intermédiaire");
    expect(within(best).getByRole("status")).toHaveTextContent(/^Exact\. λ = 5,2e-1 : erreur test 0,134, contre 0,236 sans pénalité et 1,021 au maximum/);
  });

  test("an outlier keeps the best test error at 0,183 whatever λ, against 0,134 without it", async () => {
    open(<Ridge />);
    const last = step("Un point aberrant, que la pénalité ne répare pas");
    const quiz = await answer(last, /^Sans ce point, le meilleur λ donne une erreur test de 0,134/, "non : elle reste nettement plus haute");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Le meilleur est 0,183, soit 1,36 fois l’erreur d’avant/);
    expect(seen(last)).toHaveTextContent(/meilleure possible 0,183, contre 0,134 sans lui/);
  });

  test("the last step opens the workshop", async () => {
    open(<Ridge />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});

describe("LASSO: the lesson", () => {
  test("it opens on the lesson: four steps, with a picture from the first one", () => {
    open(<Lasso />);
    expect(titles()).toEqual([
      "Une facture avec un coin en zéro", "Des coefficients exactement nuls", "Trop de pénalité : plus aucune variable",
      "Une sélection qui change avec l’échantillon",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("on a corner of the diamond a coefficient is exactly zero, and the sentence to keep waits for the answer", async () => {
    open(<Lasso />);
    const first = step("Une facture avec un coin en zéro");
    expect(within(first).queryByText(/LASSO pénalise la somme des valeurs absolues/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^On monte λ : le losange se resserre/, "exactement zéro");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Exactement zéro : à λ = 8,4e-2, un des deux coefficients est nul/);
    expect(within(first).getByText(/LASSO pénalise la somme des valeurs absolues/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("at the best λ, three of nine coefficients are zero and the test error is the lowest", async () => {
    open(<Lasso />);
    const second = step("Des coefficients exactement nuls");
    const quiz = await answer(second, /^Au λ qui donne la plus basse erreur test \(1,4e-2\)/, "de 1 à 5");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 3 sur 9, et il reste x, x\^2, x\^5, x\^6, x\^7, x\^8.*0,119/);
  });

  test("a maximum penalty zeroes everything and the model predicts the mean", async () => {
    open(<Lasso />);
    const third = step("Trop de pénalité : plus aucune variable");
    const quiz = await answer(third, /^On pousse λ à son maximum \(3,2e\+0\)/, "la moyenne des y, quel que soit x");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 9 coefficients nuls sur 9 : la courbe est plate\. L’erreur test monte à 1,076, contre 0,119/);
  });

  test("a second sample of the same relation keeps other variables", async () => {
    open(<Lasso />);
    const last = step("Une sélection qui change avec l’échantillon");
    const quiz = await answer(last, /^Même relation, un nouvel échantillon de quatorze points/, "ne sont pas les mêmes");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Premier échantillon : x, x\^2, x\^5, x\^6, x\^9\. Second : x, x\^3, x\^8/);
  });
});

describe("Elastic Net: the lesson", () => {
  test("it opens on the lesson: four steps, with a picture from the first one", () => {
    open(<ElasticNet />);
    expect(titles()).toEqual([
      "Deux factures, un curseur", "La part L1 sélectionne", "Aucun mélange ne gagne d’avance", "Un point aberrant, quel que soit le mélange",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("a circle has no corner: no zero coefficient at α = 0, one at α = 1", async () => {
    open(<ElasticNet />);
    const first = step("Deux factures, un curseur");
    expect(within(first).queryByText(/Elastic Net additionne les deux pénalités/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Pour λ = 8,4e-2, LASSO \(α = 1\) place le contact sur un coin/, "aucun : un cercle n’a pas de coin");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0 coefficient nul à α = 0, contre 1 à α = 1/);
    expect(within(first).getByText(/Elastic Net additionne les deux pénalités/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the zeros at the same λ go from 0 to 2 to 4 as α goes from 0 to 0,5 to 1", async () => {
    open(<ElasticNet />);
    const second = step("La part L1 sélectionne");
    const quiz = await answer(second, /^Au même λ = 1,8e-2, il y a 0 coefficient nul à α = 0 et 4 à α = 1/, "entre les deux");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2 sur 9 : entre Ridge \(0\) et LASSO \(4\)/);
  });

  test("no mix wins in advance: here LASSO has the lowest test error, and the ranking may change on other data", async () => {
    open(<ElasticNet />);
    const third = step("Aucun mélange ne gagne d’avance");
    const quiz = await answer(third, /^Parmi α = 0 \(Ridge\), α = 0,25, 0,5, 0,75 et α = 1 \(LASSO\)/, "LASSO (α = 1)");
    expect(within(quiz).getByRole("status")).toHaveTextContent(
      /^Exact\. α = 1,00 : 0,119\. Les autres : α = 0,00, 0,134 ; α = 0,25, 0,125 ; α = 0,50, 0,124 ; α = 0,75, 0,122\. Sur d’autres données, le classement pourrait changer\./,
    );
  });

  test("an outlier keeps the test error at 0,183 whatever the mix", async () => {
    open(<ElasticNet />);
    const last = step("Un point aberrant, quel que soit le mélange");
    const quiz = await answer(last, /^Sans ce point, le meilleur λ \(à α = 0,5\) donne une erreur test de 0,124/, "non : elle reste nettement plus haute");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Le meilleur est 0,183, soit 1,48 fois l’erreur d’avant/);
  });
});
