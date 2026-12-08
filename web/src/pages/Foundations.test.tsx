import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import BiasVariance from "./BiasVariance";
import CrossValidation from "./CrossValidation";
import Encoding from "./Encoding";
import Losses from "./Losses";
import Scaling from "./Scaling";
import TrainTest from "./TrainTest";

const open = (page: React.JSX.Element, route = "/") => render(<MemoryRouter initialEntries={[route]}>{page}</MemoryRouter>);
const stat = (name: string | RegExp) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent;

const press = (name: string | RegExp) => userEvent.setup().click(screen.getByRole("button", { name }));

test("a score measured on the training points is repaired by measuring elsewhere", async () => {
  open(<TrainTest />, "/?moment=casser");
  expect(stat("Erreur annoncée comme « test »")).toBe(stat("Erreur entraînement"));
  await press("mis de côté");
  expect(stat("Erreur annoncée comme « test »")).not.toBe(stat("Erreur entraînement"));
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("stepping through random splits changes the test error", async () => {
  open(<TrainTest />, "/?moment=atelier");
  await press("Le hasard du découpage");
  const before = stat("Erreur test");
  await userEvent.setup().click(screen.getByRole("button", { name: "Étape suivante" }));
  expect(screen.getByText("découpage 2 / 50")).toBeInTheDocument();
  expect(stat("Erreur test")).not.toBe(before);
});

test("a single sample has no variance; more samples reveal it", async () => {
  open(<BiasVariance />, "/?moment=atelier");
  const user = userEvent.setup();
  expect(screen.getByText("tirage 8 / 60")).toBeInTheDocument();
  for (let i = 0; i < 7; i++) await user.click(screen.getByRole("button", { name: "Étape précédente" }));
  expect(stat("Variance en x₀")).toBe("0,0000");
  await user.click(screen.getByRole("button", { name: "Étape suivante" }));
  expect(stat("Variance en x₀")).not.toBe("0,0000");
});

test("the degree tab and the degree slider work together", async () => {
  open(<BiasVariance />, "/?moment=atelier");
  await press("Selon le degré");
  expect(screen.getByRole("img", { name: /en fonction du degré/i })).toBeInTheDocument();
  const before = stat("Biais² en x₀");
  fireEvent.change(screen.getByRole("slider", { name: "Quel degré pour la courbe ?" }), { target: { value: "1" } });
  expect(stat("Biais² en x₀")).not.toBe(before);
});

test("a model too rigid is repaired by giving it more flexibility", async () => {
  open(<BiasVariance />, "/?moment=casser");
  expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider", { name: "Quel degré pour la courbe ?" }), { target: { value: "3" } });
  expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
});

test("leave-one-out runs one round per point", async () => {
  open(<CrossValidation />, "/?moment=atelier");
  expect(screen.getByText("tour 1 / 5")).toBeInTheDocument();
  fireEvent.change(screen.getByRole("slider", { name: "En combien de blocs ?" }), { target: { value: "30" } });
  expect(screen.getByText("tour 1 / 30")).toBeInTheDocument();
});

test("an expanding window never validates the first block", async () => {
  open(<CrossValidation />, "/?moment=atelier");
  await userEvent.setup().click(screen.getByRole("button", { name: "Fenêtre croissante" }));
  expect(screen.getByText("tour 1 / 4")).toBeInTheDocument();
});

describe("train / test: the lesson", () => {
  const lesson = (route = "/") => open(<TrainTest />, route);
  const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });

  test("it opens on the lesson: five steps, with the chart that stays in view", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Que vaut l’erreur sur les points appris ?", "Pourquoi mettre des points de côté ?", "Combien de points mettre de côté ?",
      "Et si les points ont un ordre dans le temps ?", "Choisir le degré, sans tricher",
    ]);
  });

  test("the first question is answered from the real errors of twelve degrees, and its sentence to keep waits for the answer", async () => {
    lesson();
    expect(screen.queryByText(/l’erreur d’entraînement est optimiste/)).not.toBeInTheDocument(); // it would give the answer away
    const question = screen.getByText(/^En passant du degré 1 au degré 12/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(question).getByRole("button", { name: "Elle baisse d’abord, puis remonte" }));
    expect(within(question).getByRole("status")).toHaveTextContent(/^Exact\. Au degré \d+, l’erreur sur les losanges est la plus basse \(\d+,\d+\) ; au degré 12, elle monte à \d+,\d+/);
    expect(screen.getByText(/l’erreur d’entraînement est optimiste/, { selector: "p.keep" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Quel degré pour la courbe ?" })).toHaveValue("12"); // the answer moves the reader to degree 12
  });

  test("a wrong answer is told why as well", async () => {
    lesson();
    const question = screen.getByText(/^En passant du degré 1 au degré 12/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(question).getByRole("button", { name: "Elle baisse aussi" }));
    expect(within(question).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
  });

  test("measuring on the training points gives the training error, measuring on the points set aside does not", async () => {
    lesson();
    expect(reading(/^Mesurée sur 12 points mis de côté, l’erreur vaut \d+,\d+, contre \d+,\d+ à l’entraînement\./)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "d’entraînement" }));
    expect(reading(/c’est l’erreur d’entraînement elle-même/)).toBeInTheDocument();
  });

  test("two test points make the measurement unstable, twenty-four steady it", () => {
    lesson();
    expect(reading(/^Avec 2 points de test, l’erreur va de \d+,\d+ à \d+,\d+ selon le tirage/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("slider", { name: "Combien de points mis de côté ?" }), { target: { value: "24" } });
    expect(reading(/^Avec 24 points de test, l’erreur va de/)).toBeInTheDocument();
  });

  test("a series is tested on its last points, and the error is far larger than at random", async () => {
    lesson();
    expect(reading(/^Découpage au hasard : erreur test/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: "Chronologique" }));
    const [, later, random] = /^Les 12 derniers : erreur test (\d+,\d+), contre (\d+,\d+) au hasard/.exec(reading(/^Les 12 derniers/).textContent!)!.map((v) => Number(v.replace(",", ".")));
    expect(later).toBeGreaterThan(10 * random); // read from the real fits: extending the curve costs far more than filling it in
    expect(reading(/^Les 12 derniers/)).toHaveTextContent("Prolonger la courbe");
  });

  test("the closing questions tell why, from the figures of the page", async () => {
    lesson();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const first = within(check).getByText(/^Une courbe de degré 12 a une erreur d’entraînement de/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(first).getByRole("button", { name: "Non : cela ne dit rien du neuf" }));
    expect(within(first).getByRole("status")).toHaveTextContent(/^Exact\. Sur les points mis de côté, la même courbe se trompe de \d+,\d+, soit \d+ fois plus\./);
  });

  test("the last step sends to the workshop, and the old address of the course opens the memo", async () => {
    lesson();
    await press("Ouvrir l’atelier");
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    cleanup();
    lesson("/?moment=cours");
    for (const h of ["En une phrase", "La formule", "Ce qui peut mal tourner"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
  });
});

describe("bias and variance: the lesson", () => {
  const lesson = (route = "/") => open(<BiasVariance />, route);
  const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });
  const slide = (name: string, value: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });

  test("it opens on the lesson: five steps, with the chart that stays in view", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Un jeu de données n’est qu’un tirage", "Le biais : ce que le modèle rate toujours", "La variance : ce qui change d’un tirage à l’autre",
      "Les trois morceaux de l’erreur", "Quel degré choisir ?",
    ]);
  });

  test("with one draw there is one curve and no variance to see; with more, the prediction spreads", () => {
    lesson();
    slide("Combien de tirages ?", 1);
    expect(reading(/^Un seul tirage/)).toBeInTheDocument();
    slide("Combien de tirages ?", 30);
    expect(reading(/^Sur 30 tirages, la prédiction en x₀ .* va de \d,\d+ à \d,\d+/)).toBeInTheDocument();
  });

  test("a rigid curve has a bias that dominates, a flexible one has almost none", () => {
    lesson();
    const step = screen.getByRole("heading", { name: "Le biais : ce que le modèle rate toujours" }).closest("li") as HTMLElement;
    const degree = () => within(step).getByRole("slider", { name: "Quel degré pour la courbe ?" });
    fireEvent.change(degree(), { target: { value: "1" } });
    expect(step.querySelector("p.see")).toHaveTextContent(/^Degré 1 : biais² \d,\d+, variance \d,\d+\. La courbe moyenne s’écarte de la vraie relation : c’est le biais qui domine\./);
    fireEvent.change(degree(), { target: { value: "5" } });
    expect(step.querySelector("p.see")).toHaveTextContent(/il n’y a presque plus de biais/);
  });

  test("the question on more points is answered from the fits, and its sentence to keep waits for the answer", async () => {
    lesson();
    expect(screen.queryByText(/plus de points calme la variance/, { selector: "p.keep" })).not.toBeInTheDocument(); // it would give the answer away
    const question = screen.getByText(/^Au degré 3, si chaque échantillon passe de 15 à 60 points/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(question).getByRole("button", { name: "baisse" }));
    expect(within(question).getByRole("status")).toHaveTextContent(/^Exact\. Elle passe de \d,\d+ à \d,\d+ : avec plus de points/);
    expect(screen.getByText(/plus de points calme la variance/, { selector: "p.keep" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Combien de points par échantillon ?" })).toHaveValue("60");
  });

  test("the three pieces add up to the expected error", () => {
    lesson();
    slide("Où mesurer l’erreur (x₀) ?", 0.2);
    const [noise, bias, variance, total] = /Bruit (\d,\d+) \+ biais² (\d,\d+) \+ variance (\d,\d+) = (\d,\d+)\./.exec(reading(/Bruit \d,\d+ \+ biais²/).textContent!)!.slice(1).map((v) => Number(v.replace(",", ".")));
    expect(noise + bias + variance).toBeCloseTo(total, 3);
  });

  test("the degree chart names the best degree", () => {
    lesson();
    const step = screen.getByRole("heading", { name: "Quel degré choisir ?" }).closest("li") as HTMLElement;
    fireEvent.change(within(step).getByRole("slider", { name: "Quel degré pour la courbe ?" }), { target: { value: "10" } });
    expect(step.querySelector("p.see")).toHaveTextContent(/Le plus bas est au degré 3, à \d,\d+\./);
    fireEvent.change(within(step).getByRole("slider", { name: "Quel degré pour la courbe ?" }), { target: { value: "3" } });
    expect(step.querySelector("p.see")).toHaveTextContent(/C’est le degré qui fait l’erreur la plus basse\./);
  });

  test("the closing questions tell why, from the figures of the page", async () => {
    lesson();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const second = within(check).getByText(/^Un modèle de degré 1 se trompe/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(second).getByRole("button", { name: "Non : le biais ne bouge pas" }));
    expect(within(second).getByRole("status")).toHaveTextContent(/^Exact\. Le biais² passe de \d,\d+ à \d,\d+ : plus de points calme la variance/);
  });

  test("the last step sends to the workshop, and the old address of the course opens the memo", async () => {
    lesson();
    await press("Ouvrir l’atelier");
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    cleanup();
    lesson("/?moment=cours");
    for (const h of ["En une phrase", "La formule", "Ce qui peut mal tourner"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
  });
});

describe("cross-validation: the lesson", () => {
  const lesson = (route = "/") => open(<CrossValidation />, route);
  const reading = (re: RegExp) => screen.getByText(re, { selector: "p.see" });

  test("it opens on the lesson: four steps, with the chart that stays in view", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Chaque bloc passe à son tour en examen", "En combien de blocs couper ?", "Choisir le degré", "Et si les observations ont un ordre dans le temps ?",
    ]);
  });

  test("the rounds are played one by one, and the score is told once every fold has been through", async () => {
    lesson();
    expect(reading(/^Tour 1 : \d+ points passent l’examen/)).toBeInTheDocument();
    expect(screen.queryByText(/Les 5 blocs sont passés/)).not.toBeInTheDocument();
    for (let i = 0; i < 4; i++) await press("Tour suivant");
    expect(reading(/^Tour 5 :/)).toHaveTextContent(/Les 5 blocs sont passés : la note est leur moyenne, \d,\d+, à ± \d,\d+ près\./);
    expect(screen.getByRole("button", { name: "Tour suivant" })).toBeDisabled();
  });

  test("the question on two folds is answered from twenty shuffles, and its sentence to keep waits for the answer", async () => {
    lesson();
    expect(screen.queryByText(/chaque modèle apprend sur une moitié des données/, { selector: "p.keep" })).not.toBeInTheDocument(); // it would give the answer away
    const question = screen.getByText(/^On mélange les points 20 fois, au degré 3/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(question).getByRole("button", { name: "beaucoup plus variable" }));
    expect(within(question).getByRole("status")).toHaveTextContent(/^Exact\. Avec 2 blocs, l’écart type de la note vaut \d,\d+ ; avec 5 blocs, \d,\d+\./);
    expect(screen.getByText(/chaque modèle apprend sur une moitié des données/, { selector: "p.keep" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "En combien de blocs ?" })).toHaveValue("2");
  });

  test("more folds steady the score: one fold per point leaves no shuffle to vary", () => {
    lesson();
    fireEvent.change(screen.getByRole("slider", { name: "En combien de blocs ?" }), { target: { value: "30" } });
    expect(reading(/^Avec 30 blocs, 20 mélanges donnent des notes de (\d,\d+) à \1 \(écart type 0(,0+)?, moyenne/)).toBeInTheDocument();
  });

  test("the training error would pick the most flexible degree, cross-validation does not", () => {
    lesson();
    const step = screen.getByRole("heading", { name: "Choisir le degré" }).closest("li") as HTMLElement;
    fireEvent.change(within(step).getByRole("slider", { name: "Quel degré pour la courbe ?" }), { target: { value: "10" } });
    expect(step.querySelector("p.see")).toHaveTextContent(/^Degré 10 : validation croisée \d,\d+ ± \d,\d+, entraînement \d,\d+\./);
    expect(step.querySelector("p.see")).toHaveTextContent(/le plus simple dessous est le degré 3\./);
  });

  test("a series scored on its past alone is far worse than with shuffled folds", async () => {
    lesson();
    const step = screen.getByRole("heading", { name: "Et si les observations ont un ordre dans le temps ?" }).closest("li") as HTMLElement;
    await userEvent.setup().click(within(step).getByRole("button", { name: "Fenêtre croissante" }));
    const [, grown, shuffled] = /^Fenêtre croissante : score (\d+,\d+) ± \d+,\d+\. Pour comparaison, blocs mélangés (\d+,\d+)/.exec(step.querySelector("p.see")!.textContent!)!.map((v) => Number(v.replace(",", ".")));
    expect(grown).toBeGreaterThan(10 * shuffled);
  });

  test("the closing questions tell why, from the figures of the page", async () => {
    lesson();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const second = within(check).getByText(/^L’erreur d’entraînement la plus basse est au degré 10/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(second).getByRole("button", { name: "Non : la validation croisée dit autre chose" }));
    expect(within(second).getByRole("status")).toHaveTextContent(/^Exact\. Au degré 10, la validation croisée donne \d,\d+, contre \d,\d+ au degré 3\./);
  });

  test("the last step sends to the workshop, and the old address of the course opens the memo", async () => {
    lesson();
    await press("Ouvrir l’atelier");
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    cleanup();
    lesson("/?moment=cours");
    for (const h of ["En une phrase", "La formule", "Ce qui peut mal tourner"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
  });
});

describe("feature scaling: the lesson", () => {
  const lesson = () => open(<Scaling />);
  const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!; // the quiz answers in a p.see too, before the reading
  const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
  const answer = async (within_: HTMLElement, question: RegExp, option: string) => {
    const quiz = within(within_).getByText(question).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
    return quiz;
  };

  test("it opens on the lesson: four steps", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Un revenu en euros, un taux entre 0 et 1", "Un client écrase tous les autres", "Qui est sensible à l’unité ?", "Écrire les nouveaux clients",
    ]);
  });

  test("standardizing the two columns brings the neighbors’ error down, and the sentence to keep waits for the answer", async () => {
    lesson();
    const first = step("Un revenu en euros, un taux entre 0 et 1");
    expect(within(first).queryByText(/une méthode qui mesure des distances lit des nombres/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^On réécrit les deux colonnes en écarts-types/, "baisser nettement");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle passe à 17,0 %/);
    expect(within(first).getByText(/une méthode qui mesure des distances lit des nombres/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Écrits centrés-réduits, un revenu de 36 000 € devient −0,179\. Les 15 plus proches voisins se trompent sur 17,0 % des clients de test, contre 28,4 % avec les colonnes telles quelles\./);
  });

  test("one client at ten million leaves the middle clients next to nothing of the axis", async () => {
    lesson();
    const second = step("Un client écrase tous les autres");
    const quiz = await answer(second, /^Un client déclare 10 000 000 € de revenu/, "presque plus rien");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Ils passent de 38,8 % à 0,5 %/);
    expect(seen(second)).toHaveTextContent(/occupent 0,5 % de l’axe/);
    await userEvent.setup().click(within(second).getByRole("button", { name: "rognées, puis centrées-réduites" }));
    expect(seen(second)).toHaveTextContent(/rogné au repère des 99 %, les 9 clients sur 10 du milieu occupent 71,7 % de l’axe/);
  });

  test("the unit moves the neighbors and ridge, not the line or the tree, and standardizing removes it", async () => {
    lesson();
    const third = step("Qui est sensible à l’unité ?");
    const quiz = await answer(third, /^On écrit le revenu en millions d’euros/, "15 plus proches voisins");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/Voisins : de 28,4 % à 16,9 %.*droite sans pénalité : de 16,2 % à 16,2 %.*arbre : de 18,1 % à 18,1 %/);
    await userEvent.setup().click(within(third).getByRole("button", { name: "oui" }));
    expect(seen(third)).toHaveTextContent(/Ce sont les mêmes nombres dans les trois unités/);
  });

  test("new clients written with their own numbers are announced like ordinary ones", async () => {
    lesson();
    const fourth = step("Écrire les nouveaux clients");
    const quiz = await answer(fourth, /^500 nouveaux clients arrivent ensemble/, "à peu près aussi nombreux");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/Le modèle annonce 27,6 %, alors que le risque réel est de 53,8 %\. Écrits avec les nombres de l’entraînement, ils recevraient 55,0 %\./);
    fireEvent.change(within(fourth).getByRole("slider", { name: "Combien de nouveaux clients arrivent ensemble ?" }), { target: { value: "0" } });
    expect(seen(fourth)).toHaveTextContent(/Seul, ce client est sa propre moyenne/);
  });

  test("the closing questions tell why, from the figures of the page", async () => {
    lesson();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const second = within(check).getByText(/^Un arbre de décision se trompe sur 18,1 %/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(second).getByRole("button", { name: "Non : il ne regarde que l’ordre des valeurs" }));
    expect(within(second).getByRole("status")).toHaveTextContent(/^Exact\. En millions d’euros, il se trompe sur 18,1 %/);
  });
});

describe("categorical encoding: the lesson", () => {
  const lesson = () => open(<Encoding />);
  const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
  const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
  const answer = async (from: HTMLElement, question: RegExp, option: string) => {
    const quiz = within(from).getByText(question).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
    return quiz;
  };

  test("it opens on the lesson: four steps", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Un nombre ou une colonne par quartier", "Une colonne de trop", "Un quartier où l’on a peu vendu", "Quand le nom est presque unique",
    ]);
  });

  test("one column per neighborhood brings the error down to chance, and the sentence to keep waits for the answer", async () => {
    lesson();
    const first = step("Un nombre ou une colonne par quartier");
    expect(within(first).queryByText(/numéroter les catégories leur invente un ordre et des écarts/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Avec ces numéros, l’erreur sur 600 ventes nouvelles est de 131 k€/, "au niveau du hasard seul (45 k€)");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle tombe à 43 k€/);
    expect(within(first).getByText(/numéroter les catégories leur invente un ordre et des écarts/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Chaque quartier a sa colonne/);
  });

  test("a column too many leaves the error where it was, and only 6 of 7 columns say something", async () => {
    lesson();
    const second = step("Une colonne de trop");
    const quiz = await answer(second, /^Avec une constante et toutes les colonnes/, "la même");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle reste à 43 k€ : les sept colonnes n’en disent que 6 indépendantes/);
    expect(seen(second)).toHaveTextContent(/Il n’y a que 6 colonnes indépendantes sur 7/);
  });

  test("a neighborhood with 3 sales varies four times more than with 40", async () => {
    lesson();
    const third = step("Un quartier où l’on a peu vendu");
    const quiz = await answer(third, /^Avec 40 ventes dans « Île »/, "plus de trois fois plus");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle varie de 25 k€, soit 4,0 fois plus/);
    expect(within(third).getByRole("slider", { name: "Combien de ventes dans ce quartier ?" })).toHaveValue("3");
    expect(seen(third)).toHaveTextContent(/^Avec 3 ventes, l’estimation du prix du quartier change de 25 k€/);
  });

  test("a mean that contains the sale is no better than a constant answer on new sales", async () => {
    lesson();
    const fourth = step("Quand le nom est presque unique");
    const quiz = await answer(fourth, /^Chaque commune est écrite par la moyenne de ses ventes, la vente comprise/, "à peine meilleure qu’une réponse constante");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elle monte à 58 k€, contre 58 k€ pour une réponse constante.*Calculée sur les autres parts, elle donne 54 k€\./);
  });

  test("the closing questions tell why, from the figures of the page", async () => {
    lesson();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const second = within(check).getByText(/^Un quartier arrive, « Université »/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(second).getByRole("button", { name: "Le prix moyen de tous les quartiers" }));
    expect(within(second).getByRole("status")).toHaveTextContent(/^Exact\. Des zéros annoncent un prix de 0 k€ et se trompent de 316 k€ ; le prix moyen annonce 359 k€ et se trompe de 65 k€/);
  });
});

describe("loss functions: the lesson", () => {
  const lesson = () => open(<Losses />);
  const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
  const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
  const answer = async (from: HTMLElement, question: RegExp, option: string) => {
    const quiz = within(from).getByText(question).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
    return quiz;
  };

  test("it opens on the lesson: five steps", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Une perte est un barème", "Le barème change la réponse", "Un point à l’écart tire la droite", "Classer avec une marge", "Juger une probabilité",
    ]);
  });

  test("a gap three times larger costs nine times as much squared, and the sentence to keep waits for the answer", async () => {
    lesson();
    const zero = step("Une perte est un barème");
    expect(within(zero).queryByText(/une perte dit ce que coûte un écart/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(zero, /^Un écart passe de 1 à 3/, "9");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Par 9 : .* 3 fois plus en valeur absolue et 5 fois plus avec Huber/);
    expect(within(zero).getByText(/une perte dit ce que coûte un écart/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(zero)).toHaveTextContent(/^Pour un écart de 3,0, le carré coûte 9,00, la valeur absolue 3,00 et Huber 5,00 \(seuil 1\)\./);
  });

  test("the mean wins under squared loss and the median under absolute loss, and the sentence to keep waits for the answer", async () => {
    lesson();
    const first = step("Le barème change la réponse");
    expect(within(first).queryByText(/au carré, le modèle vise la moyenne/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Les valeurs sont 1, 2, 3, 4 et 100/, "la moyenne, 22");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Répondre 22 coûte 7[  ]610 au carré, contre 9[  ]415 pour 3/);
    expect(within(first).getByText(/au carré, le modèle vise la moyenne/, { selector: "p.keep" })).toBeInTheDocument();
    fireEvent.change(within(first).getByRole("slider", { name: "Quelle valeur pour la dernière réponse ?" }), { target: { value: "4" } });
    expect(seen(first)).toHaveTextContent(/^Avec 4 comme dernière valeur, la moyenne vaut 2,8 et la médiane 3\./);
  });

  test("lowering the point turns the squared line, hardly the absolute one", async () => {
    lesson();
    const second = step("Un point à l’écart tire la droite");
    const quiz = await answer(second, /^Avec le point à −0,6, la droite absolue a une pente de 0,76/, "ne bougera presque pas");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Sa pente reste à 0,76, alors que celle de la droite au carré passe de 0,42 à 0,10\./);
    expect(within(second).getByRole("slider", { name: "À quelle hauteur placer le point à l’écart ?" })).toHaveValue("-1.8");
  });

  test("a well-classified point is still charged by the squared loss, almost nothing by the others", async () => {
    lesson();
    const third = step("Classer avec une marge");
    const quiz = await answer(third, /^Un point est bien classé, avec une marge de 3/, "le carré");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À la marge 3, la logistique coûte 0,049, la charnière 0,000, le carré 4,000/);
    expect(seen(third)).toBeTruthy();
  });

  test("sure and wrong, cross-entropy keeps its slope and the squared error flattens", async () => {
    lesson();
    const fourth = step("Juger une probabilité");
    const quiz = await answer(fourth, /^Le modèle est sûr que non \(score −8\)/, "l’entropie croisée");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. La pente de l’entropie croisée vaut −1,000, celle de l’erreur au carré −0,0007/);
    expect(within(fourth).getByRole("slider", { name: "Quel est le score du modèle ?" })).toHaveValue("-8");
  });

  test("the closing questions tell why, from the figures of the page", async () => {
    lesson();
    const check = screen.getByRole("heading", { name: "Vérifiez-vous" }).closest("section") as HTMLElement;
    const first = within(check).getByText(/^Quelques réponses sont aberrantes/).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(first).getByRole("button", { name: "Absolue ou Huber" }));
    expect(within(first).getByRole("status")).toHaveTextContent(/^Exact\. Sur 1, 2, 3, 4 et 100, la valeur absolue choisit la médiane 3 \(coût 101\)/);
  });
});
