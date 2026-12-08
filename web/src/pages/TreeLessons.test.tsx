import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Bagging from "./Bagging";
import Boosting from "./Boosting";
import DecisionTree from "./DecisionTree";
import RandomForest from "./RandomForest";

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

describe("decision tree: the lesson", () => {
  test("it opens on the lesson: six steps, with a picture from the first one", () => {
    open(<DecisionTree />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Une question qui sépare", "L’arbre pose ses questions une à une", "Trop de questions : le bruit appris par cœur",
      "Choisir la profondeur sans toucher au test", "Un arbre change avec l’échantillon", "Une frontière oblique devient un escalier",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("x₁ is the better cut, and the sentence to keep waits for the answer", async () => {
    open(<DecisionTree />);
    const first = step("Une question qui sépare");
    expect(within(first).queryByText(/à chaque nœud, l’arbre garde la question qui mélange le moins/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Avant toute coupe, 160 clients dont 83 font défaut/, "x₁");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. x₁ ≤ 0,55 ramène G de 0,499 à 0,431, contre 0,489 pour x₂ ≤ 0,01/);
    expect(within(first).getByText(/à chaque nœud, l’arbre garde la question qui mélange le moins/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/Coupe x₁ ≤ 0,55 : impureté 0,431, gain 0,068\. C’est la meilleure coupe possible/);
  });

  test("three cuts bring the training error under 20 %, and it stays there until the ninth", async () => {
    open(<DecisionTree />);
    const second = step("L’arbre pose ses questions une à une");
    const quiz = await answer(second, /^Sans aucune coupe, l’arbre répond la même chose à tout le monde et se trompe sur 48,1 %/, "sous 20 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 18,1 %, avec 4 feuilles\. Elle reste à 18,1 % de la coupe 3 à la coupe 9/);
    expect(seen(second)).toHaveTextContent(/3 coupes, 4 feuilles : l’erreur d’entraînement est de 18,1 %/);
  });

  test("a tree of depth 10 learns the noise: 8,8 % on training and 22,7 % on new clients, against 15,7 % at depth 3", async () => {
    open(<DecisionTree />);
    const third = step("Trop de questions : le bruit appris par cœur");
    const quiz = await answer(third, /^À profondeur 3, l’arbre a 8 feuilles : 18,1 % d’erreur d’entraînement et 15,7 %/, "plus haute");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 22,7 % contre 15,7 % : 25 feuilles ont appris le bruit de 160 clients/);
    expect(seen(third)).toHaveTextContent(/Profondeur 10 : 25 feuilles, 8,8 % d’erreur d’entraînement, 22,7 % sur de nouveaux clients\..*a appris le bruit/);
  });

  test("cross-validation picks depth 2, which the one-standard-error rule keeps", async () => {
    open(<DecisionTree />);
    const fourth = step("Choisir la profondeur sans toucher au test");
    const quiz = await answer(fourth, /^Parmi les profondeurs de 1 à 10, laquelle donne la plus basse erreur/, "2 ou 3");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Profondeur 2 : 21,3 % d’erreur \(± 2,5 %\), contre 28,7 % à la profondeur 10\. La règle d’une erreur type.*retient la même/);
    expect(seen(fourth)).toHaveTextContent(/Profondeur 2 : 21,3 % d’erreur en validation croisée \(± 2,5 %\), 18,1 % à l’entraînement/);
  });

  test("the first question of twenty resampled trees moves over 0,55, and over 0,05 with 640 clients", async () => {
    open(<DecisionTree />);
    const fifth = step("Un arbre change avec l’échantillon");
    const quiz = await answer(fifth, /^Les 20 arbres posent tous leur première question sur la même variable/, "plus de 0,2");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. De 0,17 à 0,73 : une étendue de 0,55.*Avec 640 clients, elle tombe à 0,05/);
    expect(seen(fifth)).toHaveTextContent(/Avec 640 clients, le seuil de la première question va de 0,50 à 0,55/);
  });

  test("a logistic regression makes less than half the errors of the staircase on a diagonal border", async () => {
    open(<DecisionTree />);
    const last = step("Une frontière oblique devient un escalier");
    const quiz = await answer(last, /^Un arbre de 8 niveaux, 18 feuilles, se trompe sur 12,0 %/, "moins de la moitié des erreurs de l’arbre");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 4,8 % contre 12,0 %/);
    expect(seen(last)).toHaveTextContent(/Régression logistique : 4,8 % d’erreur sur de nouveaux clients, avec trois coefficients/);
  });

  test("the last step opens the workshop", async () => {
    open(<DecisionTree />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});

describe("bagging: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Bagging />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Tirer avec remise : certains reviennent, d’autres manquent", "L’écart entre les tirages mesure l’incertitude", "Moyenner des modèles appris sur chaque tirage",
      "La moyenne enlève de la variance, pas du biais", "Des mois qui se suivent : tirer par blocs",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("a draw leaves out 37 % of the clients, and the sentence to keep waits for the answer", async () => {
    open(<Bagging />);
    const first = step("Tirer avec remise : certains reviennent, d’autres manquent");
    expect(within(first).queryByText(/un tirage avec remise de n clients parmi n en laisse de côté environ 37 %/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Un tirage de 100 clients parmi 100, avec remise/, "environ 37 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 36,6 % : \(1 − 1\/n\)ⁿ, et cette formule tend vers 1\/e ≈ 0,368/);
    expect(within(first).getByText(/un tirage avec remise de n clients parmi n en laisse de côté environ 37 %/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/Avec 100 clients, le tirage n° 1 en laisse 38,0 % de côté ; la formule \(1 − 1\/n\)ⁿ donne 36,6 %/);
  });

  test("the draws spread as the formula says: 0,0411 against 0,0414", async () => {
    open(<Bagging />);
    const second = step("L’écart entre les tirages mesure l’incertitude");
    const quiz = await answer(second, /^Avec 100 clients et 200 tirages, l’écart-type des tirages sera/, "voisin");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,0411 contre 0,0414 : 99 % de celui de la formule, sans l’avoir utilisée/);
    expect(seen(second)).toHaveTextContent(/^1000 tirages de 100 clients\. Les tirages retrouvent l’écart-type de la formule/);
  });

  test("averaging 25 deep trees brings the error from 0,190 to 0,133", async () => {
    open(<Bagging />);
    const third = step("Moyenner des modèles appris sur chaque tirage");
    const quiz = await answer(third, /^Appris une fois sur les 60 points, l’arbre profond se trompe de 0,190/, "plus basse");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,133 contre 0,190/);
    expect(seen(third)).toHaveTextContent(/^25 modèles : erreur 0,133\. La moyenne se trompe moins que le même modèle/);
  });

  test("averaging one-split trees leaves the bias where it was: 0,0450 against 0,0471", async () => {
    open(<Bagging />);
    const fourth = step("La moyenne enlève de la variance, pas du biais");
    const quiz = await answer(fourth, /^Avec des arbres à une seule coupe, le biais² d’un modèle vaut 0,0471/, "à peu près le même");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,0450 contre 0,0471, alors que la variance passe de 0,0273 à 0,0144/);
    expect(seen(fourth)).toHaveTextContent(/^Arbre à 1 coupe\. La moyenne divise la variance par 1,9.*Le biais², lui, reste grand : 0,045/);
  });

  test("drawn one by one, the months announce 0,067 for a true 0,153; blocks of 12 announce 0,140", async () => {
    open(<Bagging />);
    const last = step("Des mois qui se suivent : tirer par blocs");
    const quiz = await answer(last, /^Les 240 mois se suivent/, "trop petite : elle se croit plus sûre qu’elle n’est");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,067 annoncé, contre 0,153 pour le vrai/);
    expect(seen(last)).toHaveTextContent(/Blocs de 12 mois : le bootstrap annonce 0,140, le vrai vaut 0,153/);
  });

  test("the self-check shows a line barely changes, copies are one tree, and ρσ² is left", async () => {
    open(<Bagging />);
    const check = document.querySelector(".selfcheck") as HTMLElement;
    const line = await answer(check, /^On moyenne 100 droites/, "presque la même");
    expect(within(line).getByRole("status")).toHaveTextContent(/^Exact\. 0,193\./);
    const copies = await answer(check, /^Chaque arbre est appris sur tout l’échantillon, sans remise/, "exactement un seul arbre");
    expect(within(copies).getByRole("status")).toHaveTextContent(/^Exact\. 1 arbre différent sur 100 : erreur 0,190, comme l’arbre appris une fois \(0,190\)/);
    const limit = await answer(check, /^Les B modèles ont la même variance σ²/, "ρσ²");
    expect(within(limit).getByRole("status")).toHaveTextContent(/^Exact\..*100 modèles laissent déjà 0,31 de la variance d’un seul/);
  });

  test("the last step opens the workshop", async () => {
    open(<Bagging />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});

describe("random forest: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<RandomForest />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Chaque arbre apprend son tirage, la forêt fait la moyenne", "Combien d’arbres : l’erreur baisse, puis se stabilise", "Des arbres moins semblables font une meilleure moyenne",
      "L’erreur hors du sac : une note gratuite", "Quelles colonnes comptent : l’importance par permutation",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("a hundred trees cut the error of a single tree from 28,0 % to 18,5 %, and the sentence to keep waits for the answer", async () => {
    open(<RandomForest />);
    const first = step("Chaque arbre apprend son tirage, la forêt fait la moyenne");
    expect(within(first).queryByText(/la forêt répond par la moyenne d’arbres profonds/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Un arbre profond seul se trompe en moyenne sur 28,0 % des clients neufs/, "plusieurs points de moins");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 18,5 % : 9,5 points de moins/);
    expect(within(first).getByText(/la forêt répond par la moyenne d’arbres profonds/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^100 arbres : 18,5 % d’erreur sur du neuf\. La forêt fait 9,5 points d’erreur de moins qu’un arbre seul/);
  });

  test("ten trees are at 22,0 %; a hundred gain 3,5 points more, and 25 are already at 18,8 %", async () => {
    open(<RandomForest />);
    const second = step("Combien d’arbres : l’erreur baisse, puis se stabilise");
    const quiz = await answer(second, /^Avec 10 arbres, l’erreur sur du neuf est de 22,0 % \(contre 29,5 % avec un seul\)/, "de plus de 3 points");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 18,5 % avec 100 arbres, 3,5 points de moins\. La forêt est déjà à 18,8 % dès 25 arbres/);
    expect(seen(second)).toHaveTextContent(/100 arbres : 18,5 % sur du neuf, 17,3 % hors du sac, 0,0 % à l’entraînement/);
  });

  test("drawing the feature at random lowers the correlation between trees from 0,53 to 0,45", async () => {
    open(<RandomForest />);
    const third = step("Des arbres moins semblables font une meilleure moyenne");
    const quiz = await answer(third, /^Avec le bagging, la corrélation entre arbres vaut ρ = 0,53/, "plus basse");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. ρ = 0,45 contre 0,53 : le plancher passe de 0,53 σ² à 0,45 σ²\. L’erreur sur du neuf passe de 20,0 % à 18,5 %/);
    expect(seen(third)).toHaveTextContent(/Forêt aléatoire : ρ = 0,45, plancher 0,45 σ², 18,5 % d’erreur sur du neuf avec 100 arbres/);
  });

  test("the out-of-bag error, 17,3 %, is the honest score: the training error is 0,0 %", async () => {
    open(<RandomForest />);
    const fourth = step("L’erreur hors du sac : une note gratuite");
    const quiz = await answer(fourth, /^La forêt se trompe sur 0,0 % des clients qui ont servi à l’apprendre/, "l’erreur hors du sac");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Hors du sac : 17,3 % ; sur du neuf : 18,5 % ; à l’entraînement : 0,0 %/);
    expect(seen(fourth)).toHaveTextContent(/Client n° 1, en défaut : 36 arbres sur 100 ne l’ont jamais vu, et votent 61 % de défaut\. La forêt entière vote 86 %/);
  });

  test("by impurity the two noise columns get 23 % of the importance; by permutation, 1 %", async () => {
    open(<RandomForest />);
    const last = step("Quelles colonnes comptent : l’importance par permutation");
    const quiz = await answer(last, /^Mesurée par impureté, quelle part de l’importance les deux colonnes/, "de 10 à 40 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 23 % : l’entraînement a trouvé des coupes utiles dans du hasard\..*−0,5 et 0,4 points/);
    expect(seen(last)).toHaveTextContent(/Par impureté, les deux colonnes de hasard reçoivent 23 % de l’importance/);
    await userEvent.setup().click(within(within(last).getByRole("group", { name: "Mesurer l’importance comment ?" })).getByRole("button", { name: "par permutation" }));
    expect(seen(last)).toHaveTextContent(/Par permutation, elles reçoivent 1 % de l’importance/);
  });

  test("the self-check: 37 of 100 trees miss a client, 0 % training error says nothing, more trees do not overfit", async () => {
    open(<RandomForest />);
    const check = document.querySelector(".selfcheck") as HTMLElement;
    const absent = await answer(check, /^Chaque arbre est appris sur un tirage de 150 clients parmi 150/, "37");
    expect(within(absent).getByRole("status")).toHaveTextContent(/^Exact\. 36,5 en moyenne : \(1 − 1\/150\)\^150 ≈ 0,367/);
    const training = await answer(check, /^La forêt de 100 arbres se trompe sur 0 % des clients d’entraînement/, "Non : chaque client a été vu par la plupart des arbres");
    expect(within(training).getByRole("status")).toHaveTextContent(/^Exact\. Sur du neuf elle se trompe sur 18,5 %, et hors du sac sur 17,3 %/);
    const more = await answer(check, /^À partir de 25 arbres, la forêt se trompe sur 18,8 %/, "à peu près la même : la courbe se stabilise");
    expect(within(more).getByRole("status")).toHaveTextContent(/^Exact\. 18,5 %\. Au-delà, l’erreur reste entre 18,5 % et 19,0 %/);
  });

  test("the last step opens the workshop", async () => {
    open(<RandomForest />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});

describe("boosting: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Boosting />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Corriger les restes, un petit arbre à la fois", "Garder seulement une part de chaque arbre", "Trop d’arbres : le boosting surapprend",
      "AdaBoost : peser les erreurs", "XGBoost : rétrécir les feuilles, refuser les coupes inutiles",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("five trees bring the error from 0,332 to 0,200, and the sentence to keep waits for the answer", async () => {
    open(<Boosting />);
    const first = step("Corriger les restes, un petit arbre à la fois");
    expect(within(first).queryByText(/le boosting part de la moyenne, regarde ce qui reste/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Sans aucun arbre, le modèle répond la moyenne : 0,332 d’erreur sur de nouveaux points/, "entre 0,12 et 0,28");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,200 : cinq coupes, et l’erreur est déjà passée de 0,332 à 0,200\. Il en reste à gagner : avec 100 arbres, 0,113/);
    expect(within(first).getByText(/le boosting part de la moyenne, regarde ce qui reste/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^5 arbres : 0,200 d’erreur sur de nouveaux points/);
  });

  test("with η = 1 the error ends higher, 0,125 against 0,113, and its best point comes at 34 trees", async () => {
    open(<Boosting />);
    const second = step("Garder seulement une part de chaque arbre");
    const quiz = await answer(second, /^À une seule question par arbre, η = 0,3 atteint 0,113 après 100 arbres/, "plus haute");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,125 contre 0,113\. Avec η = 1, le meilleur point est atteint dès 34 arbres \(0,118\)/);
    expect(seen(second)).toHaveTextContent(/η = 1,00, 100 arbres : 0,125 sur de nouveaux points\. Le meilleur nombre d’arbres, pour cet η, est 34/);
  });

  test("trees of 3 questions fit the training points almost perfectly, and the error on new points rises from 0,112 to 0,161", async () => {
    open(<Boosting />);
    const third = step("Trop d’arbres : le boosting surapprend");
    const quiz = await answer(third, /^Avec des arbres de 3 questions d’affilée \(η = 0,3\), l’erreur d’entraînement tombe à 3,5e-4/, "remonte après un minimum");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Minimum de 0,112 à 8 arbres, puis 0,161 après 100/);
    expect(seen(third)).toHaveTextContent(/3 questions par arbre, 100 arbres : 3,5e-4 à l’entraînement, 0,161 sur de nouveaux points/);
  });

  test("eighty stumps draw a disk with 7,3 % of the new points wrong, against 30,5 % for the first stump", async () => {
    open(<Boosting />);
    const fourth = step("AdaBoost : peser les erreurs");
    const quiz = await answer(fourth, /^Une souche seule, une seule coupe droite, ne sait pas dessiner un disque : ici, la première se trompe sur 30,5 %/, "sous 10 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 7,3 % : à force de s’occuper des points ratés, 80 coupes droites dessinent un disque\. Avec 8 souches, 11,9 %/);
    expect(seen(fourth)).toHaveTextContent(/^80 souches : 7,3 % des nouveaux points mal classés/);
  });

  test("refusing the splits that gain less than γ = 0,1 keeps 139 leaves of 698, and the error falls from 0,161 to 0,111", async () => {
    open(<Boosting />);
    const last = step("XGBoost : rétrécir les feuilles, refuser les coupes inutiles");
    const quiz = await answer(last, /^Sans retouche, 100 arbres profonds gardent 698 feuilles et font 0,161 d’erreur/, "entre 50 et 500 feuilles");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 139 feuilles, et 0,111 d’erreur sur de nouveaux points, contre 0,161/);
    expect(seen(last)).toHaveTextContent(/^λ = 0,0, γ = 0,10 : 139 feuilles, 0,111 sur de nouveaux points\. La retouche paie/);
  });

  test("the self-check: wrong labels are learned, a forest hardly overfits but boosting does, and a stump at 50 % has no say", async () => {
    open(<Boosting />);
    const check = document.querySelector(".selfcheck") as HTMLElement;
    const labels = await answer(check, /^Avec une étiquette sur cinq fausse, AdaBoost se trompe, après 80 souches, sur 14,4 %/, "nettement plus souvent");
    expect(within(labels).getByRole("status")).toHaveTextContent(/^Exact\. 26,6 % : il a appris des erreurs d’étiquette/);
    const forest = await answer(check, /^Au-delà du bon nombre d’arbres, ajouter des arbres/, "ne fait pas surapprendre une forêt, mais fait surapprendre un boosting");
    expect(within(forest).getByRole("status")).toHaveTextContent(/^Exact\. Forêt : l’erreur sur du neuf ne remonte que de 0,5 point.*elle remonte de 0,049, de 0,112 à 0,161/);
    const say = await answer(check, /^Une souche AdaBoost dont l’erreur pondérée est de 50 %/, "0 : son vote ne compte pas");
    expect(within(say).getByRole("status")).toHaveTextContent(/^Exact\. α = ½ ln\(1\) = 0\. La première souche, à 30,6 % d’erreur pondérée, vote avec α = 0,41/);
  });

  test("the last step opens the workshop", async () => {
    open(<Boosting />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});
