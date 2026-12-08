import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";
import Attention from "./Attention";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Attention /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });
const written = (list: string) => within(screen.getByRole("list", { name: list })).getAllByRole("listitem");
const quizOf = (re: RegExp) => screen.getByText(re).closest(".quiz") as HTMLElement;
const answer = async (quiz: HTMLElement, name: string) => userEvent.setup().click(within(quiz).getByRole("button", { name }));

const SENSE = "Sens retenu";
const ANSWER = "Réponse";
const NEXT = "Mot attendu";
const INSIST = "Avec quelle insistance chercher des indices ?";
const READ = "Combien de mots ont été lus ?";

describe("attention: the workshop", () => {
  test("a question set by hand decides what « avocat » means", async () => {
    open();
    expect(stat(SENSE)).toBe("juriste");
    expect(stat("Mot le plus regardé")).toBe("tribunal");
    await press("ajoute l’avocat à la salade");
    expect(stat(SENSE)).toBe("fruit");
    await press("l’avocat mange au tribunal");
    set(INSIST, 0);
    expect(stat(SENSE)).toBe("indécis");
    expect(stat("Mot le plus regardé")).toBe("aucun");
    // Two words with the same value share one point, and one name.
    await press("l’avocat plaide au tribunal");
    expect(within(screen.getByRole("img", { name: /deux sens/ })).getByText("plaide, tribunal")).toBeInTheDocument();
  });

  test("the weights learnt follow the question, pass after pass", async () => {
    open();
    await press("Des poids appris");
    expect(stat(ANSWER)).toBe("princesse");
    expect(stat("Mot le plus regardé")).toBe("princesse");
    expect(stat("Phrases jamais vues réussies")).toBe("12 sur 12");
    await press("Envers qui ?");
    expect(within(screen.getByRole("img", { name: "Où regarde la question" })).getByText("question")).toBeInTheDocument();
    expect(stat(ANSWER)).toBe("roi");
    expect(stat("Mot le plus regardé")).toBe("roi");
    await press("Réinitialiser");
    expect(screen.getByText("Passages : 0 sur 20")).toBeInTheDocument();
    expect(stat("Phrases jamais vues réussies")).not.toBe("12 sur 12");
  });

  test("the sentence is read word by word, each looking only at those before", async () => {
    open();
    await press("Mot après mot");
    expect(stat(NEXT)).toBe("reine");
    expect(stat("Mots lus")).toBe("6 sur 6");
    // The whole question is too long for a chart's margin: it is called « question » there.
    const map = screen.getByRole("img", { name: /qui regarde quoi/ });
    expect(within(map).getAllByText("question")).toHaveLength(2);
    set(READ, 1);
    expect(stat("Mots lus")).toBe("1 sur 6");
    expect(Number(stat("Probabilité").replace(" %", ""))).toBeLessThan(50);
  });
});

describe("attention: the challenges", () => {
  test("each broken head is repaired by its own setting", async () => {
    open("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    expect(written("Les réponses")).toHaveLength(12);
    await press("Seize nombres par mot");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("Donner la place de chaque mot");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("Lire l’avenir");
    expect(written("Les phrases écrites")).toHaveLength(10);
    await press("Cacher les mots qui suivent");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("Un seul mot rafle tout");
    expect(screen.getAllByRole("img", { name: /Les poids d’une question au hasard/ })).toHaveLength(2);
    await press("Diviser par √64");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  }, 60000);
});

describe("attention: a lesson and a memo", () => {
  test("the lesson opens on seven steps and an eighth that leads to the workshop", () => {
    open("/");
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Poser une question aux autres mots", "Le sens se décide dans la phrase", "Des poids appris", "La place des mots",
      "Mot après mot", "Ne pas lire l’avenir", "Diviser par √d", "Et si on casse les réglages ?",
    ]);
  });

  test("« tribunal » takes 60 % of the weight of « avocat » when the question insists, « plaide » 30 %", async () => {
    open("/");
    const quiz = quizOf(/^Dans « l’avocat plaide au tribunal », quel mot reçoit le plus de poids/);
    await answer(quiz, "tribunal");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. « tribunal » prend 60 % du poids, devant « plaide » \(30 %\) ; « au » n’en reçoit que 2 %\./);
  });

  test("with no insistence the two senses weigh the same and nothing settles « avocat », while 2 settles it for justice", async () => {
    open("/");
    const quiz = quizOf(/^Dans « l’avocat mange au tribunal », avec une insistance de 0/);
    await answer(quiz, "indécis");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Avec 0, les cinq mots pèsent 20 % chacun : les deux sens reçoivent la même part \(0,80 pour la justice, 0,80 pour la cuisine\) et rien ne tranche : indécis\. À l’insistance 2, « tribunal » prend 60 % du poids : la justice l’emporte, 1,87 contre 0,96\./);
  });

  test("the twelve unseen sentences are all solved from the second pass, and the sentence to keep waits for the answer", async () => {
    open("/");
    expect(screen.queryByText(/plus rien n’est réglé à la main : les trois tableaux/)).not.toBeInTheDocument();
    const quiz = quizOf(/^À partir de quel passage les 12 phrases jamais vues/);
    await answer(quiz, "le passage 2");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. Phrases réussies : 0 sur 12 au passage 0, 6 au passage 1, 12 sur 12 au passage 2\. La question regarde « princesse » et répond « princesse » à 94 %\./);
    expect(screen.getByText(/plus rien n’est réglé à la main : les trois tableaux/)).toBeInTheDocument();
  });

  test("without the place of the words, half of the unseen sentences are answered the same way twice", async () => {
    open("/");
    const quiz = quizOf(/^Sans la place des mots, combien des 12 phrases/);
    await answer(quiz, "6 sur 12");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 6 sur 12, la moitié : il répond « roi » aux deux phrases faites des mêmes mots \(« un roi appelle une princesse — qui agit \? », « une princesse appelle un roi — qui agit \? »\)\. Avec la place de chaque mot : 12 sur 12\./);
  });

  test("after six words the model expects « reine » at 99 %, after one only at 33 %", async () => {
    open("/");
    const quiz = quizOf(/^Après avoir lu les six mots/);
    await answer(quiz, "presque certaine");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 99 % : la question « qui agit \? » regarde « reine »\. Après « une » seulement, le mot le plus attendu, « reine », ne reçoit que 33 %/);
  });

  test("trained without a mask the model writes 2 sentences of 100, with the mask 95, and the loss looks better without", async () => {
    open("/");
    expect(screen.queryByText(/un masque les cache, et la perte, moins flatteuse/)).not.toBeInTheDocument();
    const quiz = quizOf(/^Entraîné sans masque, combien de phrases sur 100/);
    await answer(quiz, "2 sur 100");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 2 sur 100, alors que la perte d’entraînement est de 0,186, flatteuse : le modèle a appris à recopier un mot qui n’existe pas encore\. Avec le masque : 95 sur 100, et une perte de 0,898\./);
    expect(screen.getByText(/un masque les cache, et la perte, moins flatteuse/)).toBeInTheDocument();
  });

  test("without dividing by √d one word out of eight takes 87 % of the weight, 36 % once divided by √64", async () => {
    open("/");
    const quiz = quizOf(/^Questions et clés tirées au hasard, de 64 nombres/);
    await answer(quiz, "près de 90 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 87 % du poids pour un seul mot, avant d’avoir rien appris : le softmax sature et la pente moyenne tombe à 0,18\. En divisant par √64 : 36 % et une pente de 0,77\./);
  });

  test("going further works an attention by hand", async () => {
    open("/");
    await userEvent.click(screen.getByText("L’idée en mots simples, la formule en direct, l’attention à la main, d’une tête à un transformer et les pièges"));
    const table = screen.getByRole("table", { name: "Une attention à la main" });
    const rows = within(table).getAllByRole("row").slice(1).map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent));
    expect(rows).toEqual([
      ["A", "2", "7,39", "0,67", "10"],
      ["B", "1", "2,72", "0,24", "4"],
      ["C", "0", "1,00", "0,09", "0"],
    ]);
    expect(screen.getByText(/sortie vaut 7,6/)).toBeInTheDocument();
  });

  test("the memo gives the formula, the pitfalls and the way on, and says the course only announces the subject", () => {
    open("/?moment=memo");
    for (const h of ["En une phrase", "La formule", "Ce qui peut mal tourner"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
    const hrefs = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/plongements-de-mots", "/softmax", "/reseau-de-neurones"]));
    expect(screen.getByText(/annonce l’attention pour la séance 7/)).toBeInTheDocument();
  });
});
