import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { course, parseDigits, type Course, type Digits } from "../lib/demos/digits";
import { offerDigits } from "../lib/digitsStore";
import { STROKES } from "../test/strokes";
import Digits_ from "./Digits";

const open = (route = "/?moment=atelier") => render(<MemoryRouter initialEntries={[route]}><Digits_ /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const card = () => screen.getByRole("region", { name: "Résultat" });
const sentence = () => card().querySelector("p")!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const set = (name: string, to: number) => fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(to) } });

const READ = "Chiffre reconnu";
const NEW = "Une image jamais vue";

/** Traces strokes on the drawing square, taken 200 pixels wide. */
function trace(digit: number) {
  const pad = screen.getByRole("img", { name: /Zone de dessin/ });
  pad.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 200 }) as DOMRect;
  for (const stroke of STROKES[digit]) {
    const at = ([x, y]: [number, number]) => ({ clientX: x * 200, clientY: y * 200, pointerId: 1, button: 0 });
    fireEvent.pointerDown(pad, at(stroke[0]));
    for (const point of stroke.slice(1)) fireEvent.pointerMove(pad, at(point));
    fireEvent.pointerUp(pad, at(stroke.at(-1)!));
  }
}

const bytes = () => readFileSync("public/data/mnist.bin");
let data: Digits;
let learnt: Course;

beforeAll(() => {
  data = parseDigits(gunzipSync(bytes()));
  learnt = course(data);
  learnt.finish();
}, 60000);

afterEach(() => {
  offerDigits(null);
  vi.unstubAllGlobals();
});

describe("once the network has learnt", () => {
  const ready = (route?: string) => {
    offerDigits(learnt);
    return open(route);
  };

  test("an image never shown is read before anything is drawn", () => {
    ready();
    expect(stat(READ)).toBe(String(data.test[0].label));
    expect(sentence()).toMatch(/^C’est bien un/);
    expect(stat("Images jamais vues réussies")).toBe("95 %");
    // The lesson, hidden behind the workshop, says it too.
    expect(screen.getAllByText(/a fini d’apprendre/).length).toBeGreaterThan(0);
  });

  test("what is traced on the square is read, then erased", async () => {
    ready();
    trace(7);
    expect(stat(READ)).toBe("7");
    expect(sentence()).toMatch(/Le réseau lit un 7/);
    expect(screen.getByRole("img", { name: "Ce que le réseau reçoit : votre dessin recentré" })).toBeInTheDocument();
    await press("Effacer");
    expect(stat(READ)).toBe("—");
    expect(sentence()).toBe("Dessinez un chiffre, ou prenez une image jamais vue.");
    trace(3);
    expect(stat(READ)).toBe("3");
    await press(NEW);
    expect(screen.getByRole("img", { name: `Ce que le réseau reçoit : une image jamais vue, un ${data.test[1].label}` })).toBeInTheDocument();
  });

  test("a digit is followed layer after layer", async () => {
    ready();
    trace(2);
    await press("Couche après couche");
    expect(screen.getAllByRole("img", { name: /^Couche 1, carte \d+$/ })).toHaveLength(6);
    expect(screen.getAllByRole("img", { name: /^Couche 2, carte \d+$/ })).toHaveLength(12);
    expect(screen.getByRole("img", { name: /Les probabilités des dix chiffres/ })).toBeInTheDocument();
    expect(stat("Premier choix")).toBe("2");
    expect(sentence()).toMatch(/^Le 2 devance le \d/);
    await press("Réinitialiser");
    expect(screen.getByText("Étapes : 1 sur 4")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /^Couche 1, carte/ })).not.toBeInTheDocument();
    await press("Étape suivante");
    expect(screen.getAllByRole("img", { name: /^Couche 1, carte \d+$/ })).toHaveLength(6);
    expect(screen.queryByRole("img", { name: /^Couche 2, carte/ })).not.toBeInTheDocument();
  });

  test("going back along the learning, the same digit is no longer read", async () => {
    ready();
    await press("L’apprentissage");
    expect(stat("Réussite sur 1 000 images jamais vues")).toBe("95 %");
    set("Après combien d’images ?", 0);
    expect(stat("Réussite sur 1 000 images jamais vues")).toBe("10 %");
    expect(stat("Images montrées")).toBe("0");
    expect(sentence()).toMatch(/au hasard/);
    expect(screen.getAllByRole("img", { name: /^Filtre \d de la première couche$/ })).toHaveLength(6);
  });

  test("each broken reading is repaired by its own setting", async () => {
    ready("/?moment=casser");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /^Image essayée \d/ })).toHaveLength(6);
    await press("Remettre le chiffre au centre");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("Noir sur blanc");
    await press("Inverser noir et blanc");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
    await press("Cent images seulement");
    expect(screen.getByText(/^Pas encore/)).toBeInTheDocument();
    await press("Cinquante fois plus d’images");
    expect(screen.getByText(/^Réparé/)).toBeInTheDocument();
  }, 60000);

  test("the course sheet counts the numbers of the network and names where the digits come from", async () => {
    ready("/");
    await userEvent.setup().click(screen.getByText(/^L’idée en mots simples, la formule en direct/));
    const rows = (name: string) => within(screen.getByRole("table", { name })).getAllByRole("row").slice(1)
      .map((r) => [within(r).getByRole("rowheader"), ...within(r).getAllByRole("cell")].map((c) => c.textContent!.replace(/\s/g, " ")));
    expect(rows("Les nombres du réseau")).toEqual([
      ["Filtres de la couche 1", "6 × (25 + 1)", "156"],
      ["Filtres de la couche 2", "12 × (6 × 25 + 1)", "1 812"],
      ["Couche reliée", "10 × (192 + 1)", "1 930"],
      ["Total", "", "3 898"],
    ]);
    expect(rows("Un softmax à la main")).toEqual([
      ["7", "3", "20,09", "0,84"],
      ["1", "1", "2,72", "0,11"],
      ["9", "0", "1,00", "0,04"],
    ]);
  });

  test("the memo cites the course, the data and its license, and points to the neighboring entries", () => {
    ready("/?moment=memo");
    expect(screen.getByText(/^Source : .*séance 5/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "CC BY-SA 3.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/3.0/");
    const to = (name: string) => screen.getAllByRole("link", { name }).map((a) => a.getAttribute("href"));
    expect(to("Réseaux convolutifs")).toContain("/reseaux-convolutifs");
    expect(to("Softmax")).toContain("/softmax");
  });
});

describe("while the network learns", () => {
  const few = () => course({ train: data.train.slice(0, 100), test: data.test.slice(0, 50) });

  test("the page says where it stands, keeps the challenges for later, and opens them when it is done", async () => {
    offerDigits(few());
    open();
    expect(screen.getAllByText(/^Le réseau apprend, ici/).length).toBeGreaterThan(0);
    expect(sentence()).toMatch(/apprend encore/);
    cleanup();
    offerDigits(few());
    open("/?moment=casser");
    expect(screen.getByText(/Les défis s’ouvrent quand il a terminé/)).toBeInTheDocument();
    expect(await screen.findByRole("group", { name: "Défis" }, { timeout: 20000 })).toBeInTheDocument();
  }, 30000);

  test("the digits are fetched, unpacked and learnt", async () => {
    const fetched = vi.fn(async () => new Response(bytes()));
    vi.stubGlobal("fetch", fetched);
    open();
    expect(stat(READ)).toBe("—");
    expect(sentence()).toBe("Les chiffres se chargent.");
    expect(await screen.findByRole("progressbar", {}, { timeout: 5000 })).toBeInTheDocument();
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(stat(READ)).toMatch(/^\d$/);
  }, 30000);

  test("a file that cannot be fetched is said, and can be asked for again", async () => {
    const fetched = vi.fn(async () => new Response("", { status: 404 }));
    vi.stubGlobal("fetch", fetched);
    open();
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeInTheDocument();
    expect(sentence()).toMatch(/n’ont pas pu être chargés/);
    await act(async () => { await press("Réessayer"); });
    expect(fetched).toHaveBeenCalledTimes(2);
  });
});

describe("the lesson", () => {
  const lesson = () => {
    offerDigits(learnt);
    return open("/");
  };
  const seen = (from: HTMLElement) => [...from.querySelectorAll("p.see")].at(-1)!;
  const step = (title: string) => screen.getByRole("heading", { name: title }).closest("li") as HTMLElement;
  const answer = async (from: HTMLElement, question: RegExp, option: string) => {
    const quiz = within(from).getByText(question).closest(".quiz") as HTMLElement;
    await userEvent.setup().click(within(quiz).getByRole("button", { name: option }));
    return quiz;
  };

  test("it opens on the lesson: six steps, with a picture from the first one", () => {
    lesson();
    expect(screen.getByRole("tab", { name: /^Leçon/ })).toHaveAttribute("aria-selected", "true");
    expect([...document.querySelectorAll(".lstep h3")].map((h) => h.textContent)).toEqual([
      "Le réseau lit un chiffre", "Couche après couche", "Le réseau apprend", "Le chiffre dans un coin", "Noir sur blanc", "Cent images seulement",
    ]);
    expect(document.querySelector("svg.viz")).not.toBeNull();
  });

  test("an unseen image is read at 95 % over 1 000 images, against 10 % at random; the sentence to keep waits for the answer", async () => {
    lesson();
    const first = step("Le réseau lit un chiffre");
    expect(within(first).queryByText(/pour le réseau, une image est un tableau de nombres/, { selector: "p.keep" })).not.toBeInTheDocument();
    const quiz = await answer(first, /^Sur 1 000 images qu’il n’a jamais vues/, "95 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 95 % : au hasard parmi dix chiffres, ce serait 10 %/);
    expect(within(first).getByText(/pour le réseau, une image est un tableau de nombres/, { selector: "p.keep" })).toBeInTheDocument();
    expect(seen(first)).toHaveTextContent(/^Le réseau lit « \d » à \d+ %, pour une image jamais vue, un \d\./);
  });

  test("192 cells vote for the ten digits, 1 930 numbers with the biases", async () => {
    lesson();
    const second = step("Couche après couche");
    const quiz = await answer(second, /^Après les deux couches de filtres et les regroupements/, "192");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 192 : 12 cartes de 16 cases\..* 1\s930 nombres, biais compris\. L’image, elle, compte 784 nombres/);
    expect(seen(second)).toHaveTextContent(/^Étape 4 sur 4 : 192 cases qui votent, le \d devance le \d de \d,\d\d/);
  });

  test("after 500 images the network reads 67 % of the images it has never seen, from 10 % before the first", async () => {
    lesson();
    const third = step("Le réseau apprend");
    const quiz = await answer(third, /^Après 500 images montrées/, "67 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 67 % : contre 10 % avant la première image, et 95 % après les 15\s000 images montrées/);
    expect(seen(third)).toHaveTextContent(/^Après 500 images : réussite 67 % sur des images jamais vues/);
  });

  test("shifted digits fall to 16 %, back to 95 % once recentered", async () => {
    lesson();
    const fourth = step("Le chiffre dans un coin");
    const quiz = await answer(fourth, /^Quelle réussite sur ces chiffres décalés/, "16 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 16 % : chaque filtre cherche son trait.* : 95 %\./);
    expect(seen(fourth)).toHaveTextContent(/^Réussite 95 % sur 300 images décalées/);
  });

  test("black on white falls to 9 %, to 96 % once swapped", async () => {
    lesson();
    const fifth = step("Noir sur blanc");
    const quiz = await answer(fifth, /^Quelle réussite sur ces chiffres noirs sur blanc/, "9 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 9 % : le réseau prend le papier pour de l’encre\. En inversant noir et blanc avant de lire, 96 %/);
    expect(seen(fifth)).toHaveTextContent(/^Réussite 96 % sur 300 images noires sur blanc/);
  });

  test("a network taught on a hundred images reads 82 % of the others, though it names all of its own", async () => {
    lesson();
    const sixth = step("Cent images seulement");
    const quiz = await answer(sixth, /^Quelle réussite sur 300 images jamais vues/, "82 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Exact\. 82 % : il connaît ses 100 images par cœur.* 96 %/);
    expect(seen(sixth)).toHaveTextContent(/^Réussite 96 % sur 300 images jamais vues, après 5\s000 images apprises/);
  });

  test("a wrong answer is told so, and the sentence to keep still comes", async () => {
    lesson();
    const first = step("Le réseau lit un chiffre");
    const quiz = await answer(first, /^Sur 1 000 images/, "50 %");
    expect(within(quiz).getByRole("status")).toHaveTextContent(/^Pas tout à fait\./);
    expect(within(first).getByText(/pour le réseau, une image est un tableau de nombres/, { selector: "p.keep" })).toBeInTheDocument();
  });

  test("the last step opens the workshop; the self-check has three questions", async () => {
    lesson();
    expect(document.querySelectorAll(".selfcheck .quiz, .self-check .quiz")).toHaveLength(3);
    await userEvent.setup().click(within(step("Cent images seulement")).getByRole("button", { name: "Ouvrir l’atelier" }));
    expect(screen.getByRole("tab", { name: /^Atelier/ })).toHaveAttribute("aria-selected", "true");
  });

  test("while the network is still learning, the lesson waits and says where it stands", () => {
    offerDigits(course({ train: data.train.slice(0, 100), test: data.test.slice(0, 50) }));
    open("/");
    expect(screen.getByText(/^La leçon s’ouvre quand le réseau a fini d’apprendre/)).toBeInTheDocument();
    expect(document.querySelectorAll(".lstep")).toHaveLength(0);
  });
});
