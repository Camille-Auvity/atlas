import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { course, parseDigits, type Course, type Digits } from "../lib/demos/digits";
import { offerDigits } from "../lib/digitsStore";
import { STROKES } from "../test/strokes";
import Digits_ from "./Digits";

const open = () => render(<MemoryRouter><Digits_ /></MemoryRouter>);
const stat = (name: string) => screen.getByText(name, { selector: "dt" }).nextElementSibling!.textContent!;
const card = () => screen.getByRole("region", { name: "Résultat" });
const sentence = () => card().querySelector("p")!.textContent!;
const press = (name: string) => userEvent.setup().click(screen.getByRole("button", { name }));
const tab = (name: string) => userEvent.setup().click(screen.getByRole("tab", { name }));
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
  const ready = () => {
    offerDigits(learnt);
    return open();
  };

  test("an image never shown is read before anything is drawn", () => {
    ready();
    expect(stat(READ)).toBe(String(data.test[0].label));
    expect(sentence()).toMatch(/^C’est bien un/);
    expect(stat("Images jamais vues réussies")).toBe("95 %");
    expect(screen.getByText(/a fini d’apprendre/)).toBeInTheDocument();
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
    ready();
    await tab("Casser");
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
    ready();
    await tab("Cours");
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
    expect(screen.getByText(/^Source : .*séance 5/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "CC BY-SA 3.0" })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/3.0/");
  });
});

describe("while the network learns", () => {
  const few = () => course({ train: data.train.slice(0, 100), test: data.test.slice(0, 50) });

  test("the page says where it stands, keeps the challenges for later, and opens them when it is done", async () => {
    offerDigits(few());
    open();
    expect(screen.getByText(/^Le réseau apprend, ici/)).toBeInTheDocument();
    expect(sentence()).toMatch(/apprend encore/);
    await tab("Casser");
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
