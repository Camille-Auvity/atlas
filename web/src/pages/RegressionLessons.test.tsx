import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import LinearRegression from "./LinearRegression";
import LogisticRegression from "./LogisticRegression";
import PrecisionRecall from "./PrecisionRecall";
import RocCurve from "./RocCurve";

afterEach(cleanup);

const open = (page: React.JSX.Element, route = "/") => render(<MemoryRouter initialEntries={[route]}>{page}</MemoryRouter>);
const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!; // the quiz answers in a p.see too, before the reading
const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
  const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
  await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
  return quiz;
};

describe("linear regression: the lesson", () => {
  const lesson = () => open(<LinearRegression />);

  test("it opens on the lesson: five steps", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Une droite qui colle aux points", "Un seul point qui tire la droite", "Une relation que la droite ne voit pas",
      "Deux séries qui montent ensemble", "Un bruit qui grandit avec x",
    ]);
  });

  test("the least squares line has a loss about ten times lower than the starting line, and the sentence to keep waits for the answer", async () => {
    lesson();
    const first = step("Une droite qui colle aux points");
    expect(within(first).queryByText(/la meilleure droite est celle dont les carrés d’erreur/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^La droite de départ a une perte de/, "environ 10 fois plus basse");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle tombe à 0,106, soit 9,6 fois moins/);
    expect(within(first).getByText(/la meilleure droite est celle dont les carrés d’erreur/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/c’est la perte minimale/);
  });

  test("one point out of twenty-five pulls the slope down by a third, and removing it gives the slope back", async () => {
    lesson();
    const second = step("Un seul point qui tire la droite");
    const quiz = await answer(second, /^Sans lui, la pente vaut 0,909/, "baisser d’environ un tiers");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle passe de 0,909 à 0,599, soit 34,1 % de moins/);
    await userEvent.setup().click(within(second).getByRole("button", { name: "le retirer" }));
    expect(seen(second)).toHaveTextContent(/Sans le point, la pente est 0,909/);
  });

  test("a bell leaves R² at almost nothing, and x² brings it back", async () => {
    lesson();
    const third = step("Une relation que la droite ne voit pas");
    const quiz = await answer(third, /^On ajuste une droite de y sur x/, "presque 0");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/R² = 0,00 et la pente −0,015.*R² monte à 0,95/);
    expect(seen(third)).toHaveTextContent(/Sur x², la droite reproduit 95,0 %/);
    await userEvent.setup().click(within(third).getByRole("button", { name: "x" }));
    expect(seen(third)).toHaveTextContent(/Sur x, la droite reproduit 0,0 % .*presque rien/);
  });

  test("two independent random walks look related in most cases, and not on the changes", async () => {
    lesson();
    const fourth = step("Deux séries qui montent ensemble");
    const quiz = await answer(fourth, /^Sur 1 000 paires de séries indépendantes/, "plus de la moitié");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/Dans 70,0 % des cas, contre 5,5 % pour des bruits indépendants/);
    expect(seen(fourth)).toHaveTextContent(/Sur les variations, t = /);
    await userEvent.setup().click(within(fourth).getByRole("button", { name: "les niveaux" }));
    expect(seen(fourth)).toHaveTextContent(/Sur les niveaux, t = −12,4/);
  });

  test("with growing noise the classical interval misses the slope one time in five, White’s about one in eleven", async () => {
    lesson();
    const fifth = step("Un bruit qui grandit avec x");
    const quiz = await answer(fifth, /^On construit l’intervalle à 95 %/, "environ 20 % des cas");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/Dans 20,5 % des cas, au lieu de 5 %. Avec l’erreur type de White : 8,9 %/);
    expect(seen(fifth)).toHaveTextContent(/Erreur type de White : 0,121.* 8,9 % des tirages/);
    await userEvent.setup().click(within(fifth).getByRole("button", { name: "classiques" }));
    expect(seen(fifth)).toHaveTextContent(/Erreur type classique : 0,084.* 20,5 % des tirages/);
  });

  test("the sliders of the first step move the line and its loss", () => {
    lesson();
    const first = step("Une droite qui colle aux points");
    fireEvent.change(within(first).getByRole("slider", { name: "Quelle pente (β) ?" }), { target: { value: "0.9" } });
    expect(seen(first)).toHaveTextContent(/fois la perte minimale/);
  });
});

describe("logistic regression: the lesson", () => {
  const lesson = () => open(<LogisticRegression />);

  test("it opens on the lesson: four steps", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Une probabilité, pas une droite", "Chercher la bonne courbe", "Lire le coefficient : des cotes", "Choisir le seuil d’alerte",
    ]);
  });

  test("the line leaves [0 ; 1] for more than one month in ten, and the S-curve does not; the sentence to keep waits for the answer", async () => {
    lesson();
    const first = step("Une probabilité, pas une droite");
    expect(within(first).queryByText(/une probabilité reste entre 0 et 1/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^On trace la droite des moindres carrés/, "plus d’un sur dix");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 17 mois sur 80, jusqu’à −0,163/);
    expect(within(first).getByText(/une probabilité reste entre 0 et 1/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/Avec la courbe en S, aucune probabilité ne sort de \[0 ; 1\]/);
    await userEvent.setup().click(within(first).getByRole("button", { name: "une droite" }));
    expect(seen(first)).toHaveTextContent(/La droite sort de \[0 ; 1\] pour 17 mois sur 80/);
  });

  test("the search from the flat curve takes five iterations, and the slider replays them", async () => {
    lesson();
    const second = step("Chercher la bonne courbe");
    const quiz = await answer(second, /^En partant de la courbe plate/, "quelques-unes, moins de dix");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 5 itérations : la log-vraisemblance passe de −55,45 à −27,69, avec β₀ = −1,093 et β₁ = −1,150/);
    expect(seen(second)).toHaveTextContent(/Après 5 itérations : β₀ = −1,093/);
    fireEvent.change(within(second).getByRole("slider", { name: "Après combien d’itérations ?" }), { target: { value: "0" } });
    expect(seen(second)).toHaveTextContent(/Après 0 itération : β₀ = 0,.*log-vraisemblance −55,45/);
  });

  test("a point of spread multiplies the odds by e^β₁, and moves the probability by less than that", async () => {
    lesson();
    const third = step("Lire le coefficient : des cotes");
    const quiz = await answer(third, /^Quand l’écart de taux augmente d’un point/, "multipliée par environ 0,3");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle est multipliée par e\^β₁ = 0,317, soit divisée par 3,2\. À écart nul la probabilité est 25,1 %, un point plus haut 9,6 %/);
    expect(seen(third)).toHaveTextContent(/Le rapport des cotes vaut 0,317, c’est e\^β₁/);
  });

  test("on a rare event the model shows 95 % and catches nothing, until the threshold goes down", async () => {
    lesson();
    const fourth = step("Choisir le seuil d’alerte");
    const quiz = await answer(fourth, /^Au seuil 0,5, le modèle affiche 95,0 % d’exactitude/, "presque aucune");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0 sur 4\. Répondre « jamais de récession » obtient 95,0 %\. Au seuil 0,1 : 3 récessions sur 4 détectées, au prix de 11 fausses alertes et de 85,0 % d’exactitude/);
    expect(seen(fourth)).toHaveTextContent(/Au seuil 0,10 : 3 récessions détectées sur 4, 11 fausses alertes, exactitude 85,0 % contre 95,0 % sans jamais alerter/);
  });

  test("the closing questions tell why, from the figures of the page", async () => {
    lesson();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const first = within(check).getByText(/^Un seul écart de taux sépare exactement/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(first).getByRole("button", { name: "Elle ne s’arrête pas : β₁ grandit à chaque itération" }));
    expect(within(first).getByRole("status")).toHaveTextContent(/Après 10 itérations β₁ vaut −20,1, après 25 il vaut −62,0/);
    const third = within(check).getByText(/^Sur des mois où la récession est rare/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(third).getByRole("button", { name: "On ne sait pas : « jamais de récession » fait aussi bien" }));
    expect(within(third).getByRole("status")).toHaveTextContent(/Ne jamais alerter obtient 95,0 %/);
  });
});

describe("precision, recall and F1: the lesson", () => {
  const lesson = () => open(<PrecisionRecall />);

  test("it opens on the lesson: four steps", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Deux questions sur un refus", "Attraper plus de défauts a un prix", "Un seul chiffre : le F1", "Quand les défauts sont rares",
    ]);
  });

  test("at threshold 0.5 the recall is under 40 %, and the sentence to keep waits for the answer", async () => {
    lesson();
    const first = step("Deux questions sur un refus");
    expect(within(first).queryByText(/la précision demande si les refus sont justifiés/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Au seuil 0,50, le modèle refuse/, "moins de 40 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 26,3 % : 231 défauts sur 879/);
    expect(within(first).getByText(/la précision demande si les refus sont justifiés/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("lowering the threshold to 0.15 raises the recall to 81.5 % and lowers the precision", async () => {
    lesson();
    const second = step("Attraper plus de défauts a un prix");
    const quiz = await answer(second, /^On baisse le seuil de 0,50 à 0,15/, "baisse");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle tombe à 32,6 %/);
    expect(seen(second)).toHaveTextContent(/Au seuil 0,15 : rappel 81,5 %, précision 32,6 %/);
  });

  test("a model that refuses almost everyone has a simple mean of 61 % but an F1 of 0.364", async () => {
    lesson();
    const third = step("Un seul chiffre : le F1");
    const quiz = await answer(third, /^Le modèle refuse presque tout le monde/, "bien plus bas que la moyenne simple");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,364 : la moyenne harmonique suit la plus faible/);
    expect(seen(third)).toHaveTextContent(/Au seuil 0,02 : précision 22,3 %, rappel 99,7 %, moyenne simple 61,0 %, F1 0,364/);
  });

  test("with 2 % of defaults the precision at 0.3 falls from 46.7 % to 5.8 %", async () => {
    lesson();
    const fourth = step("Quand les défauts sont rares");
    const quiz = await answer(fourth, /^Avec 22,0 % de défauts, la précision est de 46,7 %/, "divisée par plus de trois");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 5,8 % : sur 100 clients refusés, seuls 6 font défaut/);
    expect(seen(fourth)).toHaveTextContent(/Avec 2,0 % de défauts, au seuil 0,30 : précision 5,8 %/);
  });

  test("the closing questions tell why, from the figures of the page", async () => {
    lesson();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const second = within(check).getByText(/^On mesure la précision au seuil 0,3 sur un test rééquilibré/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(second).getByRole("button", { name: "Non : elle s’effondre" }));
    expect(within(second).getByRole("status")).toHaveTextContent(/Elle tombe à 5,8 %/);
    const third = within(check).getByText(/^On ajoute 1 000 bons clients faciles/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(third).getByRole("button", { name: "Il ne bouge pas : il ignore les vrais négatifs" }));
    expect(within(third).getByRole("status")).toHaveTextContent(/Il reste à 0,504, comme avant \(0,504\)\. L’exactitude, elle, passe de 76,3 % à 81,1 %/);
  });
});

describe("ROC curve and AUC: the lesson", () => {
  const lesson = () => open(<RocCurve />);

  test("it opens on the lesson: four steps", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Un point par seuil", "L’AUC : une probabilité de bon classement", "Le seuil se choisit avec les coûts", "Un AUC sur un petit test varie",
    ]);
  });

  test("catching 80 % of the defaults turns away more than 40 % of the good clients, and the sentence to keep waits for the answer", async () => {
    lesson();
    const first = step("Un point par seuil");
    expect(within(first).queryByText(/chaque seuil donne un point de la courbe ROC/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Au seuil 0,50, le modèle détecte 26,3 % des défauts/, "plus de 40 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 44,6 %, au seuil 0,16/);
    expect(within(first).getByText(/chaque seuil donne un point de la courbe ROC/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/Au seuil 0,16 : .* des défauts détectés, .* des bons clients refusés/);
  });

  test("the AUC is the share of pairs ranked correctly, and falls to a coin toss when the groups merge", async () => {
    lesson();
    const second = step("L’AUC : une probabilité de bon classement");
    const quiz = await answer(second, /^L’aire sous la courbe vaut 0,767/, "environ 77 % : l’AUC elle-même");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/Sur les .* paires \(défaut, bon client\), 76,7 % sont bien classées : le même nombre que l’aire, 0,767/);
    expect(seen(second)).toHaveTextContent(/Écart 0,00 : l’aire vaut 0,514 et 51,4 % des paires sont bien classées/);
  });

  test("the threshold of the costs is 1 / (1 + 5), and it brings the total cost close to its minimum", async () => {
    lesson();
    const third = step("Le seuil se choisit avec les coûts");
    const quiz = await answer(third, /^Un défaut manqué coûte 5 fois un bon client refusé/, "environ 0,17 : 1 / (1 + 5)");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/1 \/ \(1 \+ 5\) = 0,167\. Le coût total passe de 3\D?379 au seuil 0,5 à 2\D?278 ; le minimum sur ces clients est 2\D?219/);
    expect(seen(third)).toHaveTextContent(/Au seuil 0,17 : coût total 2\D?278, minimum 2\D?219, seuil des coûts 0,17\. À moins de 5 % du coût minimal/);
  });

  test("the AUC on 400 clients varies about three times less than on 50", async () => {
    lesson();
    const fourth = step("Un AUC sur un petit test varie");
    const quiz = await answer(fourth, /^Sur 50 clients de test/, "divisé par plus de deux");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,025 contre 0,089 : divisé par 3,5/);
    expect(seen(fourth)).toHaveTextContent(/Avec 400 clients par échantillon : 10 AUC/);
  });

  test("the closing questions tell why, from the figures of the page", async () => {
    lesson();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const first = within(check).getByText(/^On ajoute au modèle une colonne/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(first).getByRole("button", { name: /^Non : c’est une fuite/ }));
    expect(within(first).getByRole("status")).toHaveTextContent(/Avec cette colonne l’AUC vaut 1.*, contre 0,767 sans elle/);
    const third = within(check).getByText(/^Un défaut manqué coûte maintenant 10 fois/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(third).getByRole("button", { name: /^descend sous 0,17/ }));
    expect(within(third).getByRole("status")).toHaveTextContent(/Il vaut 1 \/ \(1 \+ 10\) = 0,091/);
  });
});
