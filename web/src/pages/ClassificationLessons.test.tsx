import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Boundaries from "./Boundaries";
import Multiclass from "./Multiclass";
import NaiveBayes from "./NaiveBayes";
import NearestNeighbours from "./NearestNeighbours";
import SupportVectors from "./SupportVectors";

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

describe("k nearest neighbours: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<NearestNeighbours />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Voter parmi les voisins", "Choisir k : trop petit apprend le bruit, trop grand l’oublie", "Des unités qui écrasent la distance",
      "Trop de colonnes : la malédiction de la dimension", "Des mois qui se suivent : tester sur la suite",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("11 of the 15 neighbours defaulted, and the sentence to keep waits for the answer", async () => {
    open(<NearestNeighbours />);
    const first = step("Voter parmi les voisins");
    expect(within(first).queryByText(/un cas nouveau reçoit le vote de ses k plus proches voisins/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Le nouveau client est en \(0,72 ; 0,62\)\. Parmi ses 15 plus proches voisins, combien ont fait défaut/, "plus de 10");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 11 sur 15, soit 73 % : c’est la probabilité de défaut estimée/);
    expect(within(first).getByText(/un cas nouveau reçoit le vote de ses k plus proches voisins/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^11 voisins sur 15 ont fait défaut : probabilité estimée de 73 %/);
  });

  test("k = 1 makes 24,7 % of errors on new clients, against 17,9 % for the k that cross-validation picks (13)", async () => {
    open(<NearestNeighbours />);
    const second = step("Choisir k : trop petit apprend le bruit, trop grand l’oublie");
    const quiz = await answer(second, /^Avec k = 1, aucun client d’entraînement n’est mal classé/, "au-dessus de 20 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 24,7 %, contre 17,9 % avec k = 13/);
    expect(seen(second)).toHaveTextContent(/^k = 1 : 0,0 % d’erreur à l’entraînement, 24,7 % sur de nouveaux clients/);
  });

  test("a first column written in smaller units swamps the distance: 33,5 % of errors, against 17,3 %", async () => {
    open(<NearestNeighbours />);
    const third = step("Des unités qui écrasent la distance");
    const quiz = await answer(third, /^Avec k = 15 et des colonnes standardisées, 17,3 % des nouveaux clients sont mal classés/, "plus de 30 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 33,5 %, contre 17,3 %/);
    expect(seen(third)).toHaveTextContent(/^Colonnes telles qu’écrites : 33,5 % de nouveaux clients mal classés/);
    await userEvent.setup().click(within(within(third).getByRole("group", { name: "Comment écrire les deux colonnes ?" })).getByRole("button", { name: "standardisées" }));
    expect(seen(third)).toHaveTextContent(/^Colonnes standardisées : 17,3 % de nouveaux clients mal classés/);
  });

  test("with 50 columns of chance the vote errs 40,1 %, worse than always answering “sans défaut” (36,7 %)", async () => {
    open(<NearestNeighbours />);
    const fourth = step("Trop de colonnes : la malédiction de la dimension");
    const quiz = await answer(fourth, /^Avec 15 voisins, l’erreur sur de nouveaux clients est de 17,3 %/, "pire que toujours répondre « sans défaut »");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 40,1 % : le vote fait pire qu’une réponse constante\. Le plus proche voisin est à 78 % de la distance moyenne, contre 7 %/);
    expect(seen(fourth)).toHaveTextContent(/^52 colonnes : 40,1 % d’erreur sur de nouveaux clients/);
  });

  test("tested on the last months, the R² falls from 0,997 to −3,483", async () => {
    open(<NearestNeighbours />);
    const last = step("Des mois qui se suivent : tester sur la suite");
    const quiz = await answer(last, /^Avec des mois de test tirés au hasard, le R² vaut 0,997/, "négatif : pire que répondre la moyenne");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. −3,483 : les voisins ne savent pas dépasser les niveaux déjà vus/);
    expect(seen(last)).toHaveTextContent(/^Mois de test à la fin : R² de −3,483/);
  });

  test("the self-check: k = 1 has no training error, the test stays out of the means, an even k can tie", async () => {
    open(<NearestNeighbours />);
    const check = document.querySelector(".selfcheck") as HTMLElement;
    const one = await answer(check, /^Avec k = 1, quelle part des clients d’entraînement est mal classée/, "0 % : chaque client est son propre plus proche voisin");
    expect(within(one).getByRole("status")).toHaveTextContent(/^Exact\. 0,0 % à l’entraînement, mais 24,7 % sur de nouveaux clients/);
    const scale = await answer(check, /^Pour standardiser les colonnes, on calcule moyennes et écarts-types/, "sur l’entraînement seul, puis on applique ces valeurs au test");
    expect(within(scale).getByRole("status")).toHaveTextContent(/^Exact\. Le test doit rester inconnu/);
    const tie = await answer(check, /^Avec deux classes et k = 14, que peut-il arriver au vote/, "une égalité, sept voisins de chaque côté : on prend k impair pour l’éviter");
    expect(within(tie).getByRole("status")).toHaveTextContent(/^Exact\. Avec un k pair/);
  });

  test("the last step opens the workshop", async () => {
    open(<NearestNeighbours />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});

describe("naive Bayes: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<NaiveBayes />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Partir de l’a priori, laisser chaque mot peser", "Un mot jamais vu annule tout : le lissage", "Des mesures plutôt que des mots : une cloche par classe",
      "Le prix de la naïveté : le même indice compté plusieurs fois", "L’a priori doit être celui de la population",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("perte, dette and contrat give 64 % of bad news from a prior of 40 %, and the sentence to keep waits for the answer", async () => {
    open(<NaiveBayes />);
    const first = step("Partir de l’a priori, laisser chaque mot peser");
    expect(within(first).queryByText(/Bayes naïf part de l’a priori, puis chaque indice multiplie la cote/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Un titre contient « perte », « dette » et « contrat »\. L’a priori est de 40 %/, "entre 40 et 80 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 64 % : « perte » et « dette » poussent fort vers la mauvaise nouvelle/);
    expect(within(first).getByText(/Bayes naïf part de l’a priori, puis chaque indice multiplie la cote/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^3 mots lus : 64 % de mauvaise nouvelle/);
  });

  test("a word never seen brings 99 % down to 0 %, and α = 1 brings it back to 78 %", async () => {
    open(<NaiveBayes />);
    const second = step("Un mot jamais vu annule tout : le lissage");
    const quiz = await answer(second, /^« recul, perte, dette » annoncent 99 % de mauvaise nouvelle/, "0 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0 % : un seul comptage nul annule les trois autres mots\. Avec α = 1, le même titre revient à 78 %/);
    expect(seen(second)).toHaveTextContent(/^α = 0,0 : « recul, perte, dette, record » donne 0 % de mauvaise nouvelle/);
  });

  test("one bell curve per class errs 26,2 %, against 17,3 % for the 15 nearest neighbours", async () => {
    open(<NaiveBayes />);
    const third = step("Des mesures plutôt que des mots : une cloche par classe");
    const quiz = await answer(third, /^Les 15 plus proches voisins se trompent sur 17,3 % des nouveaux clients/, "plus souvent");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 26,2 % : une seule cloche décrit mal les clients sans défaut.*48 % de défaut/);
    expect(seen(third)).toHaveTextContent(/^Client en \(0,72 ; 0,62\) : 48 % de défaut estimé/);
  });

  test("twelve copies of one clue take the gap from 1,4 to 20,2 points", async () => {
    open(<NaiveBayes />);
    const fourth = step("Le prix de la naïveté : le même indice compté plusieurs fois");
    const quiz = await answer(fourth, /^Avec un seul ratio, l’écart entre la probabilité annoncée et la fréquence observée est de 1,4 points/, "de plus de 10 points");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 20,2 points, et 84 % des clients annoncés à plus de 99 % ou moins de 1 %.*22,3 % d’erreur, contre 19,8 %/);
    expect(seen(fourth)).toHaveTextContent(/^12 ratios : écart de 20,2 points, 22,3 % de nouveaux clients mal classés/);
  });

  test("a prior of 50 % on a population with 5,0 % of defaults announces 33,0 % of risk and refuses 2018 clients", async () => {
    open(<NaiveBayes />);
    const last = step("L’a priori doit être celui de la population");
    const quiz = await answer(last, /^Le modèle est entraîné sur autant de défauts que de bons clients, alors que 5,0 % des 8000 clients font défaut/, "plus de 25 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 33,0 % en moyenne : il refuse 2018 clients, dont 307 seulement sont de vrais défauts\. Avec l’a priori réel de 5 %, il annonce 5,0 % et ne refuse que 80 clients/);
    expect(seen(last)).toHaveTextContent(/^A priori de 50 % : risque moyen annoncé de 33,0 %, pour 5,0 % de défauts réels/);
  });

  test("the self-check: a zero count cancels the product, repeated clues spoil the probabilities, the prior is replaced", async () => {
    open(<NaiveBayes />);
    const check = document.querySelector(".selfcheck") as HTMLElement;
    const zero = await answer(check, /^Un mot est absent des mauvaises nouvelles d’entraînement/, "nulle, quels que soient les autres mots");
    expect(within(zero).getByRole("status")).toHaveTextContent(/^Exact\. Le produit des probabilités contient un facteur 0 : 0 %, même si les trois autres mots annoncent 99 %/);
    const copies = await answer(check, /^Avec 12 ratios qui disent la même chose, que reste-t-il fiable/, "surtout le classement, beaucoup moins les probabilités");
    expect(within(copies).getByRole("status")).toHaveTextContent(/^Exact\. Le classement se dégrade peu \(22,3 % d’erreur contre 19,8 %\)/);
    const prior = await answer(check, /^Pour avoir assez de défauts à apprendre, on rééquilibre les classes/, "remplacer l’a priori par la part réelle de la population");
    expect(within(prior).getByRole("status")).toHaveTextContent(/^Exact\. Sinon le risque annoncé est de 33,0 % pour 5,0 % de défauts réels/);
  });

  test("the last step opens the workshop", async () => {
    open(<NaiveBayes />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});

describe("support vector machine: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<SupportVectors />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "La marge : la bande vide la plus large", "Quand les groupes se mêlent : le prix d’une intrusion", "L’astuce du noyau : courber la frontière",
      "Un noyau trop étroit : une île par client", "Quand une classe est rare : peser les intrusions",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("a client at the edge of the strip narrows the margin from 0,153 to 0,112, and the sentence to keep waits for the answer", async () => {
    open(<SupportVectors />);
    const first = step("La marge : la bande vide la plus large");
    expect(within(first).queryByText(/la machine garde la frontière dont la bande vide, la marge, est la plus large/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^La marge mesure 0,153\. On place un client qui a fait défaut en \(0,53 ; 0,53\)/, "plus étroite");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,112, contre 0,153 sans lui : le client touche la bande, il devient un vecteur de support/);
    expect(within(first).getByText(/la machine garde la frontière dont la bande vide, la marge, est la plus large/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Marge de 0,112 \(0,153 sans votre client\), 2 vecteurs de support/);
  });

  test("from C = 0,1 to C = 100 the boundary rests on 21 clients instead of 110, and the error hardly moves", async () => {
    open(<SupportVectors />);
    const second = step("Quand les groupes se mêlent : le prix d’une intrusion");
    const quiz = await answer(second, /^À C = 0,1, la frontière s’appuie sur 110 des 120 clients/, "moins de 30 clients");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 21 clients, une marge de 0,214 au lieu de 0,859\. Et l’erreur sur de nouveaux clients bouge à peine : 8,8 % contre 8,5 %/);
    expect(seen(second)).toHaveTextContent(/^C = 100 : 21 vecteurs de support sur 120, marge de 0,214, 8,8 % d’erreur sur de nouveaux clients/);
  });

  test("a Gaussian kernel takes the error from 36,7 % to 15,6 %", async () => {
    open(<SupportVectors />);
    const third = step("L’astuce du noyau : courber la frontière");
    const quiz = await answer(third, /^Une droite se trompe sur 36,7 % des nouveaux clients/, "entre 10 et 25 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 15,6 % : la frontière s’enroule autour du disque des défauts/);
    expect(seen(third)).toHaveTextContent(/^14,5 % d’erreur sur l’entraînement, 15,6 % sur de nouveaux clients/);
  });

  test("with γ = 100 the training error is 2,0 % and the error on new clients 28,0 %", async () => {
    open(<SupportVectors />);
    const fourth = step("Un noyau trop étroit : une île par client");
    const quiz = await answer(fourth, /^Avec γ = 100, l’erreur d’entraînement tombe à 2,0 %/, "au-dessus de 20 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 28,0 %, contre 15,6 % avec γ = 0,3 : .*196 vecteurs de support sur 200/);
    expect(seen(fourth)).toHaveTextContent(/^2,0 % d’erreur sur l’entraînement, 28,0 % sur de nouveaux clients/);
  });

  test("with the same price for everyone the machine detects no default; a weight × 6 detects 86 % of them", async () => {
    open(<SupportVectors />);
    const last = step("Quand une classe est rare : peser les intrusions");
    const quiz = await answer(last, /^Avec le même prix pour tous, la machine ne se trompe que sur 11,1 % des nouveaux clients/, "presque aucun");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0 % : elle gagne sur l’exactitude en ne prédisant jamais le défaut\. Avec un poids × 6, elle en détecte 86 %, au prix de 4,0 % de bons clients refusés/);
    expect(seen(last)).toHaveTextContent(/^Poids × 1 : 0 % des défauts détectés/);
  });

  test("the self-check: only the support vectors decide, a score is not a probability, columns are standardized", async () => {
    open(<SupportVectors />);
    const check = document.querySelector(".selfcheck") as HTMLElement;
    const decide = await answer(check, /^Quels clients d’entraînement déterminent la frontière/, "seulement les vecteurs de support, sur la marge ou au-delà");
    expect(within(decide).getByRole("status")).toHaveTextContent(/^Exact\. À C = 100, la frontière ne s’appuie que sur 21 clients sur 120/);
    const score = await answer(check, /^Le score d’une machine à vecteurs de support est-il une probabilité/, "non : pour en obtenir une, il faut ajuster une seconde courbe sur des données mises de côté");
    expect(within(score).getByRole("status")).toHaveTextContent(/^Exact\. Le score vaut 0 sur la frontière.*4,86 pour un client loin de la bande/);
    const scale = await answer(check, /^Avant de comparer des clients avec un noyau gaussien/, "standardiser les colonnes, comme pour les plus proches voisins");
    expect(within(scale).getByRole("status")).toHaveTextContent(/^Exact\. Le noyau repose sur des distances/);
  });

  test("the last step opens the workshop", async () => {
    open(<SupportVectors />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});

describe("softmax: the lesson", () => {
  test("it opens on the lesson: six steps, with a picture from the first one", () => {
    open(<Multiclass />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Des scores aux probabilités : seuls les écarts comptent", "Apprendre les frontières : d’abord le classement, ensuite la confiance",
      "Un contre tous : trois réponses qui ne se parlent pas", "Des certitudes de façade : la température",
      "Une classe rare coincée au milieu : peser les clients en retard", "Savoir se taire : un seuil de confiance",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("adding 10 to every score changes nothing, and the sentence to keep waits for the answer", async () => {
    open(<Multiclass />);
    const first = step("Des scores aux probabilités : seuls les écarts comptent");
    expect(within(first).queryByText(/softmax met chaque score en exponentielle puis le divise par la somme/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Les scores sont 2, 1, 0 : la classe « remboursé » reçoit 67 %/, "inchangée");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 67 %, comme avant : exp\(z \+ 10\) = exp\(z\) × exp\(10\).*Doubler les scores, en revanche, double les écarts : 87 %/);
    expect(within(first).getByText(/softmax met chaque score en exponentielle puis le divise par la somme/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^remboursé reçoit 67 %\. Le même nombre ajouté à chaque score ne change rien/);
  });

  test("after one step the error is 13,9 %, after 300 steps 13,6 %: the loss keeps falling from 0,926 to 0,361", async () => {
    open(<Multiclass />);
    const second = step("Apprendre les frontières : d’abord le classement, ensuite la confiance");
    const quiz = await answer(second, /^Après un seul pas, le modèle se trompe sur 13,9 % des nouveaux clients/, "à peu près pareil");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 13,6 %\..*de 0,926 à 0,361.*de 35 % à 50 %/);
    expect(seen(second)).toHaveTextContent(/^Perte de 0,361 après 300 pas, 13,6 % d’erreur sur de nouveaux clients/);
  });

  test("three separate models give 55 % at the centre and 138 % low down", async () => {
    open(<Multiclass />);
    const third = step("Un contre tous : trois réponses qui ne se parlent pas");
    const quiz = await answer(third, /^Pour le client placé au centre, en \(0,50 ; 0,52\)/, "bien moins de 100 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 55 % : aucun des trois modèles ne réclame vraiment ce client\..*138 %.*13,9 %.*13,6 %/);
    expect(seen(third)).toHaveTextContent(/^Les trois réponses font 55 % à elles trois\. Les trois réponses laissent un trou/);
  });

  test("a temperature of 10 leaves the error at 18,5 % and takes the loss from 2,166 to 0,503", async () => {
    open(<Multiclass />);
    const fourth = step("Des certitudes de façade : la température");
    const quiz = await answer(fourth, /^Sur de nouveaux clients, ce modèle se trompe 18,5 % du temps, et annonce 87 % d’entre eux à plus de 99 %/, "inchangée");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 18,5 %, rien n’a bougé.*de 2,166 à 0,503.*seuls 7 % des clients/);
    expect(seen(fourth)).toHaveTextContent(/^T = 10,0 : perte de 0,503 sur de nouveaux clients, 18,5 % d’erreur, 7 % de clients annoncés à plus de 99 %/);
  });

  test("a rare class finds 4 % of its clients, and 68 % with a weight × 8", async () => {
    open(<Multiclass />);
    const fifth = step("Une classe rare coincée au milieu : peser les clients en retard");
    const quiz = await answer(fifth, /^Le modèle ne se trompe que sur 9,1 % des clients/, "moins de 10 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 4 % : la classe n’est presque jamais choisie\..*8 fois.*68 %.*18,1 %/);
    expect(seen(fifth)).toHaveTextContent(/^Poids × 1 : 4 % des retards retrouvés, 9,1 % d’erreur sur l’ensemble/);
  });

  test("a threshold of 90 % keeps 61 % of the answers, with 3,5 % wrong instead of 13,6 %", async () => {
    open(<Multiclass />);
    const last = step("Savoir se taire : un seuil de confiance");
    const quiz = await answer(last, /^Le modèle répond à tous les clients, et 13,6 % de ses réponses sont fausses/, "environ 60 % des clients");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 61 % des clients, et seulement 3,5 % d’erreur parmi les réponses données\. Les 39 % restants partent chez un humain/);
    expect(seen(last)).toHaveTextContent(/^Seuil de 90 % : 61 % des clients reçoivent une réponse, 3,5 % de ces réponses sont fausses/);
  });

  test("the self-check: only the gaps matter, 100 % is not right, softmax always answers", async () => {
    open(<Multiclass />);
    const check = document.querySelector(".selfcheck") as HTMLElement;
    const gaps = await answer(check, /^Ajouter le même nombre aux trois scores change-t-il les probabilités/, "non : seuls les écarts entre scores comptent");
    expect(within(gaps).getByRole("status")).toHaveTextContent(/^Exact\. Avec les scores 2, 1, 0, la classe en tête garde 67 % après \+ 10 : 67 %/);
    const right = await answer(check, /^Des probabilités qui font 100 % sont-elles pour autant justes/, "non : il faut les vérifier sur des données mises de côté");
    expect(within(right).getByRole("status")).toHaveTextContent(/^Exact\. Le modèle appris sur très peu de clients annonce 87 % des nouveaux clients à plus de 99 %, et se trompe sur 18,5 %/);
    const silent = await answer(check, /^Un client ne ressemble à aucune classe connue/, "tout de même des probabilités qui font 100 %");
    expect(within(silent).getByRole("status")).toHaveTextContent(/^Exact\. Il faut donc un seuil\. À 90 %, le modèle ne répond plus qu’à 61 % des clients/);
  });

  test("the last step opens the workshop", async () => {
    open(<Multiclass />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});

describe("decision boundaries: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Boundaries />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "La forme de chaque modèle : ce que sa frontière peut tracer", "Deux modèles, la même note : des jugements différents",
      "Loin des données : une forme prolongée, pas apprise", "Une droite devant un disque : courber par les colonnes", "Un escalier sur une diagonale : tourner les colonnes",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("a line on the disk is wrong on 35,1 %, and the sentence to keep waits for the answer", async () => {
    open(<Boundaries />);
    const first = step("La forme de chaque modèle : ce que sa frontière peut tracer");
    expect(within(first).queryByText(/la frontière est la ligne où le modèle hésite, et sa forme vient du modèle et de ses colonnes/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Les défauts forment un disque, et la vraie règle se trompe sur 11,6 % des clients de test/, "plus de 25 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 35,1 % : sa frontière ne traverse même pas le carré.*entre 16,1 % et 19,4 %/);
    expect(within(first).getByText(/la frontière est la ligne où le modèle hésite, et sa forme vient du modèle et de ses colonnes/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^droite \(logistique\) sur un disque : 35,1 % d’erreur sur de nouveaux clients/);
  });

  test("the forest and the kernel SVM, both at 16,4 %, part ways on 124 clients", async () => {
    open(<Boundaries />);
    const second = step("Deux modèles, la même note : des jugements différents");
    const quiz = await answer(second, /^Sur le disque, la forêt et le SVM à noyau ont la même erreur : 16,4 %/, "plus de 100 clients");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 124 clients, soit 6,2 %\. Sur ces clients, la forêt a raison 50,0 % du temps/);
    expect(seen(second)).toHaveTextContent(/^Presque la même erreur, mais 124 clients sur 2 000 sont jugés différemment/);
  });

  test("with the clients stopping at x₁ = 0,6, the line is wrong on 66,5 % of those it has never seen", async () => {
    open(<Boundaries />);
    const third = step("Loin des données : une forme prolongée, pas apprise");
    const quiz = await answer(third, /^Sur le disque, les clients s’arrêtent à x₁ = 0,6\. La droite se trompe/, "plus de la moitié");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 66,5 %, quand la vraie règle ne se trompe que sur 11,0 % de ces clients\. Même le SVM à noyau fait 20,5 %/);
    expect(seen(third)).toHaveTextContent(/^Là où il n’a vu aucun client, le modèle fait 55,5 points d’erreur de plus que la vraie règle/);
  });

  test("the product of the columns leaves the line at 35,1 %, the squares bring it to 15,6 %", async () => {
    open(<Boundaries />);
    const fourth = step("Une droite devant un disque : courber par les colonnes");
    const quiz = await answer(fourth, /^La droite se trompe sur 35,1 % des clients du disque\. On lui donne en plus le produit/, "à peu près la même");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 35,1 % : un cercle s’écrit avec des carrés, pas avec un produit\. Avec x₁² et x₂², l’erreur tombe à 15,6 %/);
    expect(seen(fourth)).toHaveTextContent(/^Colonnes : avec leur produit\. 35,1 % d’erreur sur de nouveaux clients, contre 11,6 % pour la vraie règle/);
  });

  test("eight questions leave the tree at 14,9 %, turned columns bring it to 5,3 %", async () => {
    open(<Boundaries />);
    const last = step("Un escalier sur une diagonale : tourner les colonnes");
    const quiz = await answer(last, /^L’arbre de profondeur 4 se trompe sur 13,9 % des clients/, "au-dessus de 12 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 14,9 % : plus de marches, mais toujours parallèles aux axes\..*une seule question suffit : 5,3 %/);
    expect(seen(last)).toHaveTextContent(/^8 questions de suite, colonnes x₁ et x₂ : 14,9 % d’erreur sur de nouveaux clients/);
  });

  test("the self-check: the same grade hides different judgements, a model extends its shape, a tree needs turned columns", async () => {
    open(<Boundaries />);
    const check = document.querySelector(".selfcheck") as HTMLElement;
    const grade = await answer(check, /^Deux modèles ont la même erreur de test/, "non : ils peuvent en juger plus d’une centaine sur 2 000 différemment");
    expect(within(grade).getByRole("status")).toHaveTextContent(/^Exact\. La forêt et le SVM, à 16,4 % tous deux, se séparent sur 124 clients/);
    const far = await answer(check, /^Que répond un modèle là où il n’a vu aucun client/, "il prolonge sa forme, sans rien pour la corriger");
    expect(within(far).getByRole("status")).toHaveTextContent(/^Exact\. À droite de x₁ = 0,6, la droite se trompe sur 66,5 % des clients, la vraie règle sur 11,0 %/);
    const turned = await answer(check, /^Pour qu’un arbre trace bien une diagonale/, "lui donner des colonnes tournées, comme x₂ − x₁");
    expect(within(turned).getByRole("status")).toHaveTextContent(/^Exact\. 8 questions : 14,9 %\. Une seule question sur x₂ − x₁ : 5,3 %/);
  });

  test("the last step opens the workshop", async () => {
    open(<Boundaries />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });
});
