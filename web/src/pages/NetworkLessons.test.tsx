import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, test } from "vitest";
import Activations from "./Activations";
import Backprop from "./Backprop";
import Convolution from "./Convolution";
import ConvNet from "./ConvNet";
import Forward from "./Forward";
import Mountain from "./Mountain";
import NeuralNet from "./NeuralNet";
import Neuron from "./Neuron";
import Optimizers from "./Optimizers";
import Perceptron from "./Perceptron";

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

describe("the gradient mountain: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Mountain />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Sentir la pente : la flèche montre où le sol monte", "Descendre : un pas à la fois, dans le brouillard", "Le départ décide du creux où l’on arrive",
      "Un pas trop grand : sortir d’un creux étroit", "Un pas trop petit : trop lent pour arriver",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("the ground rises to the south-east, so the ball goes north-west; the sentence to keep waits for the answer", async () => {
    open(<Mountain />);
    const first = step("Sentir la pente : la flèche montre où le sol monte");
    expect(within(first).queryByText(/le gradient pointe là où le sol monte le plus vite/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Au point de départ \(0,35 ; 0,50\), le sol monte vers le sud-est/, "le nord-ouest");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. le nord-ouest : le pas de la descente est −η fois le gradient, donc à l’opposé de la flèche\. La pente vaut 3,93 ici : avec η = 0,03, le premier pas est de 0,12/);
    expect(within(first).getByText(/le gradient pointe là où le sol monte le plus vite/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Le sol monte vers le sud-est, d’une pente raide\. Le pas de la descente part à l’opposé, vers le nord-ouest/);
  });

  test("from the opening start the descent stops at −0,61 on a zero slope, while the lowest point is at −0,92", async () => {
    open(<Mountain />);
    const second = step("Descendre : un pas à la fois, dans le brouillard");
    const quiz = await answer(second, /^Du point de départ \(0,35 ; 0,50\), avec η = 0,03, la descente de 80 pas s’arrête/, "dans un creux, mais pas le plus profond");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À l’altitude −0,61, avec une pente de [^ ]+ : un creux, bien moins profond que le point le plus bas du relief, à −0,92/);
    expect(within(second).getByText(/une pente nulle n’est pas un minimum/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("from the other side of the ridge the same descent reaches the deepest valley, at −0,92", async () => {
    open(<Mountain />);
    const third = step("Le départ décide du creux où l’on arrive");
    const quiz = await answer(third, /^On repart de \(0,70 ; 0,45\), de l’autre côté de la crête/, "dans l’autre creux, le plus profond");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À l’altitude −0,92 : le point le plus bas du relief, quand l’autre départ s’arrêtait à −0,61\. Les deux descentes ont fait exactement la même chose ; seul le départ a changé/);
    expect(within(third).getByText(/le point de départ décide de celui où l’on arrive/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("in the narrow hollow η = 0,004 reaches the bottom (−0,95), and the limit is 2 over the curvature (279): 0,0072", async () => {
    open(<Mountain />);
    const fourth = step("Un pas trop grand : sortir d’un creux étroit");
    const quiz = await answer(fourth, /^Avec η = 0,020, la descente finit à l’altitude −0,02 \(le fond est à −0,95\)/, "arrive au fond et s’y arrête");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Au fond, à l’altitude −0,95, avec une pente nulle\. La courbure du creux y est de 279 : η doit rester sous 2 \/ 279 = 0,0072/);
    expect(seen(fourth)).toHaveTextContent(/^η = 0,004 : altitude −0,95 à l’arrivée pour un fond à −0,95/);
    expect(within(fourth).getByRole("slider", { name: "Quel pas de descente η ?" })).toHaveValue("0.004");
  });

  test("in the wide hollow η = 0,05, 25 times larger than 0,002, reaches the bottom (−0,60) where the small one stopped at −0,32", async () => {
    open(<Mountain />);
    const last = step("Un pas trop petit : trop lent pour arriver");
    const quiz = await answer(last, /^Avec η = 0,002, la descente n’atteint que l’altitude −0,32 en 60 pas \(le fond est à −0,60\)\. Avec 0,05, un pas 25 fois plus grand/, "arrive au fond et s’y arrête");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À l’altitude −0,60, pente [^ ]+ : au fond\. Mais le même pas qui convient ici sortirait du creux étroit de l’étape précédente/);
    expect(seen(last)).toHaveTextContent(/^η = 0,050 : altitude −0,60 à l’arrivée pour un fond à −0,60/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<Mountain />);
    const second = step("Descendre : un pas à la fois, dans le brouillard");
    const quiz = await answer(second, /^Du point de départ \(0,35 ; 0,50\)/, "au point le plus bas du relief");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(second).getByText(/une pente nulle n’est pas un minimum/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the lesson goes on to the memo", async () => {
    open(<Mountain />);
    await userEvent.setup().click(within(step("Un pas trop petit : trop lent pour arriver")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
  });

  test("the self-check has three questions, and the memo links to the next fiches", async () => {
    open(<Mountain />);
    expect(screen.getByRole("heading", { name: "Vérifiez-vous" })).toBeInTheDocument();
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Optimiseurs/ }).map((a) => a.getAttribute("href"))).toContain("/optimiseurs");
  });
});

describe("the optimisers: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Optimizers />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Une vallée étroite ralentit la descente simple", "Garder une part de la vitesse : le momentum", "Trop de vitesse : le point tourne autour du minimum",
      "Des pentes inégales : une foulée par réglage", "Dans le bruit des mini-lots : le pas doit décroître",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("on the slanted valley plain descent needs 119 steps, against 16 on a round bowl; the sentence to keep waits for the answer", async () => {
    open(<Optimizers />);
    const first = step("Une vallée étroite ralentit la descente simple");
    expect(within(first).queryByText(/quand les variables sont corrélées, la vallée est étroite/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Variables indépendantes \(ρ = 0\) : la descente simple arrive en 16 pas/, "beaucoup plus de pas");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À ρ = 0,95 : 119 pas, soit 7,4 fois plus\. Le conditionnement κ = \(1 \+ ρ\) \/ \(1 − ρ\) passe de 1 à 39,0/);
    expect(within(first).getByText(/quand les variables sont corrélées, la vallée est étroite/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^ρ = 0,95 : la descente simple arrive en 119 pas ; le conditionnement κ vaut 39,0/);
  });

  test("half the speed kept gets there in 53 steps against 119, and does nothing on a round bowl (17 against 16)", async () => {
    open(<Optimizers />);
    const second = step("Garder une part de la vitesse : le momentum");
    const quiz = await answer(second, /^Dans la vallée en biais \(ρ = 0,95\), la descente simple arrive en 119 pas\. En gardant la moitié de la vitesse/, "nettement moins de pas");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À μ = 0,5 : 53 pas, contre 119 : 2,2 fois plus vite\. Sur un bol rond \(ρ = 0\), ce même μ n’apporte rien : 17 pas contre 16/);
    expect(seen(second)).toHaveTextContent(/^Le momentum arrive 2,2 fois plus vite/);
  });

  test("μ = 0,7 gets there in 32 steps, μ = 0,9 in 97, and μ = 0,99 never does within 500", async () => {
    open(<Optimizers />);
    const third = step("Trop de vitesse : le point tourne autour du minimum");
    const quiz = await answer(third, /^Au même pas, μ = 0,7 arrive en 32 pas et μ = 0,9 en 97/, "pas du tout en 500 pas : il tourne encore autour du minimum");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À μ = 0,99 : jamais en 500 pas\. Le meilleur des trois est μ = 0,7, avec 32 pas/);
    expect(seen(third)).toHaveTextContent(/^Trop de momentum : après 500 pas, le point tourne encore autour du minimum/);
    expect(within(third).getByRole("slider", { name: "Quelle part de vitesse garder ?" })).toHaveValue("0.99");
  });

  test("with slopes 100 times apart Adam gets there in 92 steps against 376 for plain descent, and the other way round on equal slopes", async () => {
    open(<Optimizers />);
    const fourth = step("Des pentes inégales : une foulée par réglage");
    const quiz = await answer(fourth, /^Un réglage reçoit des pentes 100 fois plus fortes que l’autre/, "nettement moins de pas");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Adam arrive en 92 pas, contre 376 : 4,1 fois moins\./);
    expect(within(quiz).getByRole("status")).toHaveTextContent(/À pentes égales, c’est l’inverse : la descente simple arrive en 1 pas, Adam en 92/);
    expect(seen(fourth)).toHaveTextContent(/^Adam arrive avant les deux autres/);
  });

  test("with one example per step a shrinking step brings the gap from 0,0026 to 0,0004", async () => {
    open(<Optimizers />);
    const last = step("Dans le bruit des mini-lots : le pas doit décroître");
    const quiz = await answer(last, /^Avec un exemple par pas et un pas constant, à son meilleur pas, la descente simple reste à un écart de 0,0026 du minimum/, "bien plus petit");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Avec un pas qui décroît, l’écart tombe à 0,0004, soit 6,5 fois moins/);
    expect(within(last).getByRole("group", { name: "Le pas décroît-il au fil des époques ?" })).toBeInTheDocument();
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<Optimizers />);
    const second = step("Garder une part de la vitesse : le momentum");
    const quiz = await answer(second, /^Dans la vallée en biais/, "plus de pas");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(second).getByText(/le momentum garde une part μ de la vitesse du pas précédent/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the memo links to the next fiches", async () => {
    open(<Optimizers />);
    await userEvent.setup().click(within(step("Dans le bruit des mini-lots : le pas doit décroître")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("region", { name: "Résultat" })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Réseau de neurones/ }).map((a) => a.getAttribute("href"))).toContain("/reseau-de-neurones");
  });

  test("the self-check has three questions", () => {
    open(<Optimizers />);
    expect(screen.getByRole("heading", { name: "Vérifiez-vous" })).toBeInTheDocument();
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
  });
});

describe("the perceptron: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Perceptron />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Corriger la droite à chaque erreur", "L’ordre de visite décide de la droite trouvée", "Un couloir étroit demande plus de corrections",
      "Quand les classes se mêlent, il ne s’arrête jamais", "Une droite ne suffit pas : le ou exclusif",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("12 corrections for 40 observations, and the sentence to keep waits for the answer", async () => {
    open(<Perceptron />);
    const first = step("Corriger la droite à chaque erreur");
    expect(within(first).queryByText(/le perceptron ne corrige que lorsqu’il se trompe/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Les poids sont nuls au départ : les 40 observations comptent comme des erreurs/, "bien moins que d’observations");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 12 corrections seulement, la dernière au passage 5/);
    expect(within(first).getByText(/le perceptron ne corrige que lorsqu’il se trompe/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Plus aucune erreur : le perceptron s’arrête là/);
  });

  test("another visiting order stops after 2 corrections instead of 12, on another line", async () => {
    open(<Perceptron />);
    const second = step("L’ordre de visite décide de la droite trouvée");
    const quiz = await answer(second, /^Dans l’ordre 6, le perceptron s’arrête après 12 corrections/, "une autre droite, qui sépare aussi les classes");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2 corrections au lieu de 12, et une autre droite/);
    expect(seen(second)).toHaveTextContent(/^Ordre 7 : 2 corrections, la dernière au passage 1 ; 0 observation mal classée à la fin/);
  });

  test("a corridor of 0,05 asks for 73 corrections against 2 at 0,80, and the ceiling climbs from 15 to 1063", async () => {
    open(<Perceptron />);
    const third = step("Un couloir étroit demande plus de corrections");
    const quiz = await answer(third, /^Avec un couloir de 0,80 entre les classes, le perceptron fait 2 corrections/, "bien plus : plusieurs dizaines de plus");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 73 corrections, contre 2 : le plafond de Novikoff \(R \/ γ\)² passe de 15 à 1063/);
    expect(seen(third)).toHaveTextContent(/^73 corrections, sous le plafond de 1063/);
  });

  test("on the overlapping clouds the errors run from 8 to 16 out of 60 and never die out", async () => {
    open(<Perceptron />);
    const fourth = step("Quand les classes se mêlent, il ne s’arrête jamais");
    const quiz = await answer(fourth, /^Sur ces deux nuages, les erreurs de la droite du moment/, "montent et descendent, sans jamais s’éteindre");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Elles vont de 8 à 16 sur 60 d’un passage à l’autre, sans s’éteindre\. La meilleure droite rencontrée, gardée en poche, en fait 8/);
  });

  test("on the exclusive or a line errs on 21 of 40, and the product x₁ · x₂ removes every error in 10 corrections", async () => {
    open(<Perceptron />);
    const last = step("Une droite ne suffit pas : le ou exclusif");
    const quiz = await answer(last, /^Sur le ou exclusif, une droite seule se trompe encore sur 21 des 40 observations après 100 passages/, "aucune observation");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Aucune, après 10 corrections : le plan de \(x₁, x₂, x₁ · x₂\) sépare ce qu’aucune droite ne séparait/);
    expect(seen(last)).toHaveTextContent(/^0 observation mal classée sur 40, après 10 corrections ; le perceptron s’est arrêté/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<Perceptron />);
    const first = step("Corriger la droite à chaque erreur");
    const quiz = await answer(first, /^Les poids sont nuls au départ/, "plus que d’observations");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(first).getByText(/le perceptron ne corrige que lorsqu’il se trompe/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the memo links to the next fiches", async () => {
    open(<Perceptron />);
    await userEvent.setup().click(within(step("Une droite ne suffit pas : le ou exclusif")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Un neurone seul/ }).map((a) => a.getAttribute("href"))).toContain("/neurone");
  });

  test("the self-check has three questions", () => {
    open(<Perceptron />);
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
  });
});

describe("the single neuron: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Neuron />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Une somme pondérée, puis une fonction", "Le poids penche, le biais décale", "La pente dit comment corriger la somme",
      "La log-loss garde la pente", "Apprendre, pas à pas, et le pas qui saute",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("w = 2, b = −1, x = 1 give z = 1 and a sigmoid answers 0,731; the sentence to keep waits for the answer", async () => {
    open(<Neuron />);
    const first = step("Une somme pondérée, puis une fonction");
    expect(within(first).queryByText(/un neurone fait deux choses/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Avec un poids de 2 et un biais de −1, l’entrée x = 1 donne une somme z = 1/, "une valeur entre 0 et 1, plus petite que la somme");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,731 : la sigmoïde 1 \/ \(1 \+ e⁻ᶻ\) écrase toute somme entre 0 et 1/);
    expect(within(first).getByText(/un neurone fait deux choses/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^La sigmoïde ramène la somme entre 0 et 1 : pour cette entrée, le neurone répond 0,73/);
  });

  test("the sum vanishes at x = 0,5, and with a weight of 4 it would be at 0,25", async () => {
    open(<Neuron />);
    const second = step("Le poids penche, le biais décale");
    const quiz = await answer(second, /^Avec w = 2 et b = −1, pour quelle entrée la somme s’annule-t-elle/, "x = 0,5");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. x = 0,5 : z = b \+ w · x = −1 \+ 2 × 0,5 = 0\. Le biais seul décale ce point ; avec w = 4, il passerait à x = 0,25/);
    expect(seen(second)).toHaveTextContent(/^La somme vaut 0 en x = 0,50 ; en x = 1, elle vaut 1,00 et le neurone répond 0,731/);
  });

  test("far on the wrong side (z = −8) the squared loss gives −0,0003 and the log loss −0,9997", async () => {
    open(<Neuron />);
    const third = step("La pente dit comment corriger la somme");
    const quiz = await answer(third, /^Le neurone annonce z = −8 alors que la bonne réponse est 1/, "presque pas : la pente est presque nulle");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. −0,0003\. La sigmoïde est plate si loin de 0 : g′\(−8\) = 0,0003 écrase l’écart a − y, qui vaut −0,9997\. Avec la log-loss, au même endroit, la pente vaut −0,9997 ; avec une ReLU, exactement 0/);
    expect(seen(third)).toHaveTextContent(/^La pente est presque nulle alors que le neurone se trompe/);
  });

  test("started backwards, the log loss gets all 40 right where the squared loss gets 26 wrong even ten times longer", async () => {
    open(<Neuron />);
    const fourth = step("La log-loss garde la pente");
    const quiz = await answer(fourth, /^Avec la log-loss, au lieu de la perte au carré, après 200 passages, il se trompe sur/, "aucune observation");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Aucune\. La pente de départ est de 0,7167 avec la log-loss, contre 0,0009 avec la perte au carré\. Même dix fois plus longtemps, la perte au carré laisse encore 26 erreurs/);
    expect(seen(fourth)).toHaveTextContent(/^0 observation mal classée sur 40 après 200 passages/);
  });

  test("a step of 30 ends higher (0,354) than a step of 1 (0,308), and the loss went back up on the way", async () => {
    open(<Neuron />);
    const fifth = step("Apprendre, pas à pas, et le pas qui saute");
    const quiz = await answer(fifth, /^Avec un pas de 30 au lieu de 1, la perte après 100 passages est/, "plus haute : le pas saute par-dessus le creux");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,354, contre 0,308 avec un pas de 1 : la perte est remontée en cours de route\. Il reste 8 erreurs sur 60 avec ce pas, 8 avec l’autre/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<Neuron />);
    const third = step("La pente dit comment corriger la somme");
    const quiz = await answer(third, /^Le neurone annonce z = −8/, "beaucoup : la pente est près de −1");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(third).getByText(/là où g′\(z\) est presque nulle, le neurone apprend presque plus/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the memo links to the next fiches", async () => {
    open(<Neuron />);
    await userEvent.setup().click(within(step("Apprendre, pas à pas, et le pas qui saute")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Réseau de neurones/ }).map((a) => a.getAttribute("href"))).toContain("/reseau-de-neurones");
  });

  test("the self-check has three questions, and going further holds the pitfalls with their real figures", async () => {
    open(<Neuron />);
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
    await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
    const more = document.querySelector("details.more[open]") as HTMLElement;
    expect(within(more).getByText(/^Sans biais, la frontière est forcée de passer par l’origine : sur deux classes séparées par une droite qui n’y passe pas, le neurone se trompe sur 6 observations sur 40/)).toBeInTheDocument();
    expect(within(more).getByText(/avec un biais de départ de −2, elle ne s’allume sur aucune des 40 observations et rien ne bouge en 300 passages/)).toBeInTheDocument();
  });
});

describe("the activation functions: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Activations />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "La forme : ce que le neurone répond", "La pente : ce que le neurone laisse remonter", "À travers les couches : la sigmoïde éteint le signal",
      "Apprendre en profondeur : la sigmoïde reste en arrière", "La couche qui meurt : un tirage malchanceux",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("at z = −1 only the tanh answers a negative value; the sentence to keep waits for the answer", async () => {
    open(<Activations />);
    const first = step("La forme : ce que le neurone répond");
    expect(within(first).queryByText(/la fonction d’activation donne au réseau ses courbes/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^La somme du neurone vaut z = −1/, "tanh");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. La tanh : −0,762\. La sigmoïde répond 0,269, toujours entre 0 et 1 ; la ReLU répond 0,000/);
    expect(within(first).getByText(/la fonction d’activation donne au réseau ses courbes/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^À z = −1,0, la sigmoïde répond 0,269/);
  });

  test("at z = 6 the sigmoid lets back 0,0025: the error is divided by 405", async () => {
    open(<Activations />);
    const second = step("La pente : ce que le neurone laisse remonter");
    const quiz = await answer(second, /^Une sigmoïde reçoit une somme très positive, z = 6/, "presque nulle");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0,0025 : la sigmoïde est presque plate si loin de 0, l’erreur qui remonte est divisée par 405\. La tanh fait pire, 2,5 × 10⁻⁵ ; la ReLU, elle, laisse tout passer : 1/);
    expect(seen(second)).toHaveTextContent(/^Presque plate : l’erreur qui remonte par ce neurone est divisée par 405/);
  });

  test("through six layers of sigmoids the first receives a slope 350 times smaller than the last", async () => {
    open(<Activations />);
    const third = step("À travers les couches : la sigmoïde éteint le signal");
    const quiz = await answer(third, /^Dans 6 couches de sigmoïdes, la première couche reçoit une pente/, "plus de cent fois plus petite");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 1,4 × 10⁻⁶ contre 4,9 × 10⁻⁴ : 350 fois plus petite\. Avec la tanh ou la ReLU, les couches reçoivent des pentes du même ordre/);
    expect(seen(third)).toHaveTextContent(/^Le signal s’éteint en remontant : la première couche reçoit une pente 350 fois plus petite que la dernière couche cachée/);
  });

  test("trained in depth, three functions learn and the sigmoid stays at 55,5 % while a single layer reaches 90,8 %", async () => {
    open(<Activations />);
    const fourth = step("Apprendre en profondeur : la sigmoïde reste en arrière");
    const quiz = await answer(fourth, /^Après 100 époques à η = 0,3, combien de ces quatre fonctions/, "trois : toutes sauf la sigmoïde");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. la sigmoïde 55,5 %, la tanh 93,8 %, la ReLU 92,7 %, la ReLU à fuite 94,3 %\..*la même sigmoïde classe bien 90,8 %/);
    expect(seen(fourth)).toHaveTextContent(/^En fin d’entraînement, la sigmoïde reste sous 80 % de points bien classés/);
  });

  test("with the unlucky draw the ReLU falls to 55,5 % and its last layer is silent; the leaky one gets 94,9 %", async () => {
    open(<Activations />);
    const last = step("La couche qui meurt : un tirage malchanceux");
    const quiz = await answer(last, /^Avec un autre tirage des poids, tous les autres réglages identiques/, "tout autre chose : pas mieux que « dehors » partout");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 55,5 % : les 8 neurones de la dernière couche cachée ne sont positifs pour aucun des 200 points.*avec une ReLU à fuite, classe bien 94,9 %/);
    expect(seen(last)).toHaveTextContent(/^94,9 % des points bien classés ; 1 neurone sur 8 jamais positif/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<Activations />);
    const second = step("La pente : ce que le neurone laisse remonter");
    const quiz = await answer(second, /^Une sigmoïde reçoit une somme très positive/, "1, comme une droite");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(second).getByText(/la sigmoïde ne dépasse jamais 0,25, la ReLU vaut 1 quand elle répond/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the memo links to the next fiches", async () => {
    open(<Activations />);
    await userEvent.setup().click(within(step("La couche qui meurt : un tirage malchanceux")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Réseau de neurones/ }).map((a) => a.getAttribute("href"))).toContain("/reseau-de-neurones");
  });

  test("the self-check has three questions", () => {
    open(<Activations />);
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
  });
});

describe("the forward pass: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Forward />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "La passe, neurone après neurone", "Ce que la couche cachée fabrique", "Sans fonction entre les couches, tout se résume à une droite",
      "Compter les morceaux plats", "L’échelle oubliée",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("the first neuron receives −0,5 and answers 0: it is off, and the sentence to keep waits for the answer", async () => {
    open(<Forward />);
    const first = step("La passe, neurone après neurone");
    expect(within(first).queryByText(/chaque neurone fait une somme pondérée puis applique la ReLU/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Le premier neurone caché reçoit la somme z = −0,5/, "0");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0 : la somme est négative, le neurone est éteint et n’ajoute rien à la sortie\. Le second neurone reçoit z = 1 et répond 1 : la sortie vaut 2,5, pour une cible de 2/);
    expect(within(first).getByText(/chaque neurone fait une somme pondérée puis applique la ReLU/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Un neurone est éteint : seul l’autre pèse sur la sortie/);
  });

  test("a cut anywhere between 0,25 and 0,95 leaves no corner misclassified, against 2 at 0,2", async () => {
    open(<Forward />);
    const second = step("Ce que la couche cachée fabrique");
    const quiz = await answer(second, /^Avec une coupe à 0,2, 2 observations sur 40 sont mal classées/, "aucune");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Aucune : dès que la coupe tombe entre 0,25 et 0,95\. Aux deux bouts, la coupe se trompe sur 20 observations sur 40/);
    expect(seen(second)).toHaveTextContent(/^Vue après la couche cachée, une seule droite sépare les deux classes/);
  });

  test("with no function between the layers 10 of 40 stay wrong; a ReLU between them gets all 40 right", async () => {
    open(<Forward />);
    const third = step("Sans fonction entre les couches, tout se résume à une droite");
    const quiz = await answer(third, /^Ce réseau sans fonction se trompe encore sur/, "au moins une observation sur quatre");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 10 sur 40, avec une perte de 0,693 : celle d’un réseau qui répondrait 0,5 partout\. Une couche de plus : 13 sur 40 ; quatre fois plus de neurones : 10 sur 40 ; une ReLU entre les couches : 0 sur 40/);
    expect(seen(third)).toHaveTextContent(/^10 observations mal classées sur 40 ; perte d’entraînement 0,693/);
  });

  test("three ReLU layers cut the plane into 13 pieces, against 4 with one layer and 1 with no ReLU", async () => {
    open(<Forward />);
    const fourth = step("Compter les morceaux plats");
    const quiz = await answer(fourth, /^Avec trois couches cachées de quatre neurones et une ReLU/, "une dizaine de morceaux");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 13 morceaux, contre 4 avec une couche et 18 avec quatre\. Sans ReLU, quatre couches et 77 poids et biais ne donnent que 1 morceau/);
    expect(seen(fourth)).toHaveTextContent(/^Le plan est découpé en 13 morceaux/);
  });

  test("scaled with its own numbers the batch is missed on 23 of 40, worse than the 8 of the raw units", async () => {
    open(<Forward />);
    const last = step("L’échelle oubliée");
    const quiz = await answer(last, /^Avec les moyenne et écart-type du lot, le réseau se trompe sur/, "plus d’observations qu’avant");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 23 sur 40, contre 8 telles quelles .* Avec les nombres de l’entraînement : 0 sur 40/);
    expect(seen(last)).toHaveTextContent(/^23 observations mal classées sur 40/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<Forward />);
    const first = step("La passe, neurone après neurone");
    const quiz = await answer(first, /^Le premier neurone caché reçoit la somme/, "0,5");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(first).getByText(/chaque neurone fait une somme pondérée puis applique la ReLU/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the memo links to backpropagation", async () => {
    open(<Forward />);
    await userEvent.setup().click(within(step("L’échelle oubliée")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Rétropropagation/ }).map((a) => a.getAttribute("href"))).toContain("/retropropagation");
  });

  test("the self-check has three questions", () => {
    open(<Forward />);
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
  });
});

describe("backpropagation: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Backprop />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Remonter l’erreur, une étape à la fois", "La pente d’un poids : l’erreur arrivée fois ce qui entre", "Un seul retour pour tous les poids",
      "Le retour qui oublie g′(z)", "La perte ne suffit pas à vérifier",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("a switched-off neuron blocks the error: w₁₁ gets a slope of 0, with 4 slopes of 9 at zero; the sentence to keep waits for the answer", async () => {
    open(<Backprop />);
    const first = step("Remonter l’erreur, une étape à la fois");
    expect(within(first).queryByText(/la rétropropagation part de l’erreur en sortie/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Le neurone 1 est éteint \(z₁ = −0,5\)/, "0");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 0 : la pente de la ReLU est nulle sur un neurone éteint, et l’erreur ne passe pas\. Au total, 4 pentes sur 9 sont nulles/);
    expect(within(first).getByText(/la rétropropagation part de l’erreur en sortie/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Le retour est fini : les neuf pentes sont connues, dont 4 nulles/);
  });

  test("the slope of w₂₂ is the error that arrived (1) times what entered (2), and the nudge measures the same", async () => {
    open(<Backprop />);
    const second = step("La pente d’un poids : l’erreur arrivée fois ce qui entre");
    const quiz = await answer(second, /^L’erreur arrivée au neurone 2 vaut 1, et 2 entre par w₂₂/, "2");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2 : l’erreur arrivée au neurone fois ce qui est entré par ce poids\. En bougeant w₂₂ d’un millionième de chaque côté, on mesure 2,000 : la même pente/);
    expect(seen(second)).toHaveTextContent(/^Augmenter ce poids fait monter la perte/);
  });

  test("one weight at a time costs 105 times more multiplications than one backward pass", async () => {
    open(<Backprop />);
    const third = step("Un seul retour pour tous les poids");
    const quiz = await answer(third, /^Obtenir ainsi la pente de chacun coûte/, "une centaine de fois plus");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 105 fois plus : 58 000 multiplications, contre 552 pour l’aller et le retour\. Le retour seul coûte 1,4 passages avant/);
    expect(seen(third)).toHaveTextContent(/^Pour obtenir toutes les pentes, un poids à la fois demande 105 fois plus/);
  });

  test("skipping g′(z) ends at a loss 37 times that of the correct calculation, with the slopes off the measured ones", async () => {
    open(<Backprop />);
    const fourth = step("Le retour qui oublie g′(z)");
    const quiz = await answer(fourth, /^À la fin de l’entraînement, sa perte est, par rapport au calcul juste/, "plus de dix fois plus haute");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Plus de dix fois plus haute : 0,019, contre 5,0 × 10⁻⁴ avec le calcul juste, soit une perte 37 fois plus grande\..*0,43 fois la plus grande pente mesurée/);
    expect(seen(fourth)).toHaveTextContent(/^Perte finale 0,019, contre 5,0 × 10⁻⁴ avec le calcul juste ; écart avec la vérification : 0,43/);
  });

  test("corrected too early, the loss ends the same as with the correct calculation, and only the check sees the mistake", async () => {
    open(<Backprop />);
    const last = step("La perte ne suffit pas à vérifier");
    const quiz = await answer(last, /^À la fin de l’entraînement, sa perte est, par rapport au calcul juste/, "à peu près la même");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À peu près la même : 0,0014, contre 0,0014 avec le calcul juste\. La perte ne dit rien de la faute.*0,019 fois la plus grande pente mesurée/);
    expect(seen(last)).toHaveTextContent(/^Perte finale 0,0014, contre 0,0014 avec le calcul juste ; écart avec la vérification : 0,019/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<Backprop />);
    const first = step("Remonter l’erreur, une étape à la fois");
    const quiz = await answer(first, /^Le neurone 1 est éteint/, "1");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(first).getByText(/la rétropropagation part de l’erreur en sortie/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the memo links to the forward pass", async () => {
    open(<Backprop />);
    await userEvent.setup().click(within(step("La perte ne suffit pas à vérifier")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Propagation avant/ }).map((a) => a.getAttribute("href"))).toContain("/propagation-avant");
  });

  test("the self-check has three questions", () => {
    open(<Backprop />);
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
  });
});

describe("the neural network: the lesson", () => {
  test("it opens on the lesson: six steps, with a picture from the first one", () => {
    open(<NeuralNet />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual([
      "Chaque neurone ajoute un pli", "Oublier l’activation", "Partir de poids égaux", "Oublier de standardiser", "Entraîner trop longtemps", "Une graine n’est pas un réglage",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("two ReLU neurons are enough to go under 0,05, where one leaves 0,265; the sentence to keep waits for the answer", async () => {
    open(<NeuralNet />);
    const first = step("Chaque neurone ajoute un pli");
    expect(within(first).queryByText(/avec ReLU, chaque neurone ajoute un pli/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Combien de neurones ReLU faut-il, au minimum/, "2");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2 : avec un seul neurone, la perte de validation reste à 0,265 ; avec 2, elle tombe à 0,026\. Avec 4, 0,013 ; avec huit, 0,015/);
    expect(within(first).getByText(/avec ReLU, chaque neurone ajoute un pli/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^2 neurones, dont 2 différents ; perte de validation 0,026/);
  });

  test("with no activation the validation loss is 0,094 against 0,013 with the ReLU", async () => {
    open(<NeuralNet />);
    const second = step("Oublier l’activation");
    const quiz = await answer(second, /^Sans activation, la perte de validation finit/, "quelques fois plus haute");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Quelques fois plus haute : 0,094 sans activation, contre 0,013 avec la ReLU/);
    expect(seen(second)).toHaveTextContent(/^Perte de validation 0,094, sans activation/);
  });

  test("equal starting weights leave a single different neuron out of four", async () => {
    open(<NeuralNet />);
    const third = step("Partir de poids égaux");
    const quiz = await answer(third, /^Après l’entraînement, combien de neurones différents restent/, "1");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 1 : partis du même poids, les 4 neurones reçoivent la même correction à chaque pas\. Perte de validation 0,077, contre 0,013/);
    expect(seen(third)).toHaveTextContent(/^1 neurone différent sur 4/);
  });

  test("inputs multiplied by 100 leave a loss of 0,226 against 0,013", async () => {
    open(<NeuralNet />);
    const fourth = step("Oublier de standardiser");
    const quiz = await answer(fourth, /^Avec les entrées × 100, la perte de validation finit/, "plus de dix fois plus haute");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Plus de dix fois plus haute : 0,226 contre 0,013/);
    expect(seen(fourth)).toHaveTextContent(/^Perte de validation 0,226, entrées × 100/);
  });

  test("the validation loss is lowest at epoch 40, then climbs back to 0,100 while training falls to 0,010", async () => {
    open(<NeuralNet />);
    const fifth = step("Entraîner trop longtemps");
    const quiz = await answer(fifth, /^À quelle époque la perte de validation est-elle au plus bas/, "au tout début, bien avant la fin");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. À l’époque 40, avec 0,067\. À la fin, elle remonte à 0,100 pendant que l’entraînement tombe à 0,010/);
    expect(seen(fifth)).toHaveTextContent(/^Perte de validation finale 0,077, pour 100 époques/);
  });

  test("the seed that wins on validation does worse on new data than the mean of the ten networks", async () => {
    open(<NeuralNet />);
    const last = step("Une graine n’est pas un réglage");
    const quiz = await answer(last, /^La graine 1, gagnante sur la validation, se trompe sur du neuf/, "plus que la moyenne des dix réseaux");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Plus que la moyenne des dix réseaux : 16,0 % des cas neufs, contre 15,3 %/);
    expect(seen(last)).toHaveTextContent(/^Erreur sur du neuf : 15,3 % \(moyenne des dix\)/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<NeuralNet />);
    const first = step("Chaque neurone ajoute un pli");
    const quiz = await answer(first, /^Combien de neurones ReLU faut-il/, "1");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(first).getByText(/avec ReLU, chaque neurone ajoute un pli/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the memo links to backpropagation", async () => {
    open(<NeuralNet />);
    await userEvent.setup().click(within(step("Une graine n’est pas un réglage")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Rétropropagation/ }).map((a) => a.getAttribute("href"))).toContain("/retropropagation");
  });

  test("the self-check has three questions", () => {
    open(<NeuralNet />);
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
  });
});

describe("the convolution: the lesson", () => {
  test("it opens on the lesson: five steps, with a picture from the first one", () => {
    open(<Convolution />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual(["Le filtre, case après case", "Chaque filtre voit autre chose", "Taille, pas et marge", "La clarté trompeuse", "Passer à côté"]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("the cell at row 2, column 2 is worth 2; the sentence to keep waits for the answer", async () => {
    open(<Convolution />);
    const first = step("Le filtre, case après case");
    expect(within(first).queryByText(/à chaque place, le filtre multiplie ses neuf poids/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Avec le filtre des bords verticaux, quelle valeur à la ligne 2, colonne 2/, "2");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2 : la fenêtre touche le coin du carré.* 0 \+ 1 \+ 1 = 2\./);
    expect(within(first).getByText(/à chaque place, le filtre multiplie ses neuf poids/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Ligne 2, colonne 2 : la case vaut 2/);
  });

  test("the sharpen filter answers strongest on the drawing, at 5 against 3 and 1", async () => {
    open(<Convolution />);
    const second = step("Chaque filtre voit autre chose");
    const quiz = await answer(second, /^Sur ce dessin, quel filtre donne la réponse la plus forte/, "Netteté");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Netteté : 5\. Les autres plafonnent à 1 \(flou\), 3 \(bords verticaux\), 3 \(bords horizontaux\)/);
    expect(seen(second)).toHaveTextContent(/^Netteté : réponse la plus forte 5, somme des poids 1, carte de 14 × 14/);
  });

  test("the map of a 28 by 28 image has side 26 with 10 weights, against 530 660 fully connected", async () => {
    open(<Convolution />);
    const third = step("Taille, pas et marge");
    const quiz = await answer(third, /^Quel est le côté de la carte de sortie/, "26");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 26 : \(28 \+ 0 − 3\) \/ 1 \+ 1\. Le filtre n’a que 10 paramètres.*530\s660/);
    expect(seen(third)).toHaveTextContent(/^Carte de 26 × 26, 10 poids et biais pour le filtre, contre 530\s660/);
  });

  test("a bright area makes four false alarms; removing the mean of the weights leaves none", async () => {
    open(<Convolution />);
    const fourth = step("La clarté trompeuse");
    const quiz = await answer(fourth, /^Combien de places de la plage claire le filtre signale-t-il, à tort/, "4");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 4 : .* 0 fausse alarme, et la croix est toujours trouvée\./);
    expect(seen(fourth)).toHaveTextContent(/^0 fausse alarme, croix trouvée/);
  });

  test("with a stride of 3 the cross is found at 9 of its 81 places", async () => {
    open(<Convolution />);
    const fifth = step("Passer à côté");
    const quiz = await answer(fifth, /^Sur combien de ces places le filtre trouve-t-il la croix/, "9");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 9 sur 81 : avec un pas de 3, il ne regarde qu’une fenêtre sur 9/);
    expect(seen(fifth)).toHaveTextContent(/^81 places sur 81 où la croix est trouvée, 81 fenêtres regardées/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<Convolution />);
    const first = step("Le filtre, case après case");
    const quiz = await answer(first, /^Avec le filtre des bords verticaux/, "0");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(first).getByText(/à chaque place, le filtre multiplie ses neuf poids/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the memo links to the neural network", async () => {
    open(<Convolution />);
    await userEvent.setup().click(within(step("Passer à côté")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Réseau de neurones/ }).map((a) => a.getAttribute("href"))).toContain("/reseau-de-neurones");
  });

  test("the self-check has three questions", () => {
    open(<Convolution />);
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
  });
});

describe("the convolutional networks: the lesson", () => {
  test("it opens on the lesson: six steps, with a picture from the first one", () => {
    open(<ConvNet />);
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(titles()).toEqual(["La chaîne, étage après étage", "Les filtres s’apprennent", "Ce que voit une case", "Appris à une seule place", "La place effacée", "Le champ trop étroit"]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("the vertical bar is recognized at all 64 places; the sentence to keep waits for the answer", async () => {
    open(<ConvNet />);
    const first = step("La chaîne, étage après étage");
    expect(within(first).queryByText(/quatre filtres glissent sur l’image, la ReLU/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Sur les 64 places où l’on peut dessiner la barre debout/, "64");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 64 sur 64 : les mêmes quatre filtres glissent partout.* 55 poids et biais/);
    expect(within(first).getByText(/quatre filtres glissent sur l’image, la ReLU/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Barre debout dessinée à la ligne 8, colonne 1 : le réseau répond « barre debout », 100 %/);
  });

  test("one pass over the examples gives 82 % on new images, from 33 % before any", async () => {
    open(<ConvNet />);
    const second = step("Les filtres s’apprennent");
    const quiz = await answer(second, /^Après un seul passage sur les exemples/, "82 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 82 % : avant tout passage, 33 %, le hasard pour trois formes\. Après trois passages 97 %, après dix 100 %/);
    expect(seen(second)).toHaveTextContent(/^Après 1 passage, justesse 82 % sur de nouvelles images/);
  });

  test("two layers of 3 × 3 filters see 5 cells, ten with pooling, forty-six with four pooled layers", async () => {
    open(<ConvNet />);
    const third = step("Ce que voit une case");
    const quiz = await answer(third, /^Avec deux couches de filtres 3 × 3, sans regroupement/, "5");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 5 cases : la première couche voit 3 cases.* 10 cases ; avec quatre couches regroupées, 46/);
    expect(seen(third)).toHaveTextContent(/^2 couches : une case voit 5 cases de côté, avec 188 poids et biais/);
  });

  test("a network wired to every pixel gets 44 % on bars anywhere; sliding filters get 95 % with 55 weights", async () => {
    open(<ConvNet />);
    const fourth = step("Appris à une seule place");
    const quiz = await answer(fourth, /^Quelle justesse sur des barres placées n’importe où/, "44 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 44 % : le hasard est à 33 %.* 95 %, avec 55 poids contre 1\s667/);
    expect(seen(fourth)).toHaveTextContent(/^Justesse sur de nouvelles images : 95 %, avec 55 poids et biais/);
  });

  test("a single maximum per map is no better than a coin toss on the height; one on top and one below reach 100 %", async () => {
    open(<ConvNet />);
    const fifth = step("La place effacée");
    const quiz = await answer(fifth, /^Sur de nouvelles images, quelle justesse pour dire si la barre est en haut ou en bas/, "50 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 50 % : autant que pile ou face\. Trois fois plus de filtres donnent 48 %.* un maximum en haut et un en bas, 100 %/);
    expect(seen(fifth)).toHaveTextContent(/^Justesse sur de nouvelles images : 100 %/);
  });

  test("filters of 3 × 3 cannot tell close bars from far ones; a second layer sees 8 cells and reaches 100 %", async () => {
    open(<ConvNet />);
    const sixth = step("Le champ trop étroit");
    const quiz = await answer(sixth, /^Sur de nouvelles images, quelle justesse pour dire si les deux barres sont proches ou éloignées/, "51 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 51 % : aucune case ne voit les deux barres à la fois\. Trois fois plus de filtres donnent 53 %.* une seconde couche, 100 %.* 8 cases de côté/);
    expect(seen(sixth)).toHaveTextContent(/^Justesse sur de nouvelles images : 100 %, une case voit 8 cases de côté/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    open(<ConvNet />);
    const first = step("La chaîne, étage après étage");
    const quiz = await answer(first, /^Sur les 64 places/, "8");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(first).getByText(/quatre filtres glissent sur l’image, la ReLU/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop, and the memo links to convolution", async () => {
    open(<ConvNet />);
    await userEvent.setup().click(within(step("Le champ trop étroit")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
    await userEvent.setup().click(screen.getByRole("tab", { name: /^Mémo/ }));
    expect(screen.getAllByRole("link", { name: /Convolution/ }).map((a) => a.getAttribute("href"))).toContain("/convolution");
  });

  test("the self-check has three questions", () => {
    open(<ConvNet />);
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
  });
});
