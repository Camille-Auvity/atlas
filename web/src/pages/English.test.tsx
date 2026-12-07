import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";

// Imports are hoisted, so the choice is stored first: every module reads the page in English as it loads.
vi.hoisted(() => localStorage.setItem("atlas-lang", "en"));

import App from "../App";
import { FICHES, territoryPath, THEMES } from "../lib/catalog";
import { LANG } from "../lib/i18n";
import { OLD_PATHS } from "../lib/paths";

// Every page, read in English, must hold no French. French is recognised by its accents and by a few words no English
// sentence uses; a text with no English yet is what this test is here to find.

const WORDS = [
  "le", "la", "les", "des", "une", "est", "sont", "pour", "avec", "dans", "vous", "votre", "vos", "nous", "cette", "ces", "mais",
  "donc", "comme", "quand", "chaque", "entre", "sans", "sous", "aussi", "très", "être", "où", "puis", "alors", "ainsi", "leur", "leurs",
];
const FRENCH = new RegExp(`[éèêëàâùûüîïôçœ]|(?:^|[^\\p{L}'’-])(?:${WORDS.join("|")})(?![\\p{L}'’-])`, "iu");

/** What a visitor can read or hear on the page: its text and its labels. */
function words(root: HTMLElement): string[] {
  const labels = [...root.querySelectorAll("[aria-label],[title],[placeholder],[alt]")].flatMap((e) =>
    ["aria-label", "title", "placeholder", "alt"].map((a) => e.getAttribute(a)).filter((v): v is string => !!v));
  // What is marked as French (the name of the language, on the switch) is meant to be.
  const texts = [...root.querySelectorAll("*")].filter((e) => !e.closest('[lang="fr"]'))
    .flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent ?? ""));
  return [...labels, ...texts, document.title].map((t) => t.trim()).filter(Boolean);
}

const french = (root: HTMLElement): string[] => words(root).filter((w) => FRENCH.test(w));

/** Opens a page, then each of its parts and challenges, and returns every French text met on the way. */
async function leaks(path: string): Promise<string[]> {
  const { container } = render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  await screen.findByRole("heading", { level: 1 }, { timeout: 30000 });
  const found = new Set(french(container));
  for (const group of [".parts button", ".challenges button"]) {
    const count = container.querySelectorAll(group).length;
    for (let i = 0; i < count; i++) {
      await act(async () => { fireEvent.click(container.querySelectorAll<HTMLElement>(group)[i]); });
      french(container).forEach((w) => found.add(w));
    }
  }
  return [...found];
}

// Every fiche, with its three moments. ENGLISH_PATHS=/k-means,/lasso narrows the run to just those fiches.
const EVERY = [...FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to])), ...OLD_PATHS];
const TRANSLATED: string[] = process.env.ENGLISH_PATHS?.split(",").filter(Boolean) ?? EVERY;

const paths = [
  "/", "/fiches", ...THEMES.map(territoryPath),
  ...FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to])).filter((to) => TRANSLATED.includes(to)),
  ...OLD_PATHS.filter((to) => TRANSLATED.includes(to)),
];

describe("the page in English", () => {
  test("the language is English", () => {
    expect(LANG).toBe("en");
    expect(document.documentElement.lang).toBe("en");
  });

  test("the recogniser finds French, and leaves English alone", () => {
    expect(FRENCH.test("Voir les 52 fiches")).toBe(true);
    expect(FRENCH.test("Réglage")).toBe(true);
    expect(FRENCH.test("Set the slope for the line")).toBe(false);
    expect(FRENCH.test("k-means, Ridge (L2) and Bayes’ rule")).toBe(false);
  });

  for (const moment of ["", "?moment=casser", "?moment=cours"]) {
    describe(moment || "?moment=manipuler", () => {
      for (const path of paths) {
        if (moment && !TRANSLATED.includes(path)) continue; // only a fiche has moments
        test(path, async () => {
          expect(await leaks(path + moment)).toEqual([]);
        }, 120000);
      }
    });
  }

  // The leak test above sees the first view of a page; the 3D terrain of the gradient mountain is a second view of each part.
  test.runIf(TRANSLATED.includes("/montagne-du-gradient"))("the 3D terrain of the gradient mountain, in each part and each challenge", async () => {
    const found = new Set<string>();
    for (const moment of ["", "?moment=casser"]) {
      const { container, unmount } = render(<MemoryRouter initialEntries={[`/montagne-du-gradient${moment}`]}><App /></MemoryRouter>);
      await screen.findByRole("heading", { level: 1 }, { timeout: 30000 });
      const group = moment ? ".challenges button" : ".parts button";
      const count = container.querySelectorAll(group).length;
      for (let i = 0; i < count; i++) {
        await act(async () => { fireEvent.click(container.querySelectorAll<HTMLElement>(group)[i]); });
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "3D terrain" })); });
        expect(screen.getByRole("img", { name: /3D terrain/ })).toBeInTheDocument();
        french(container).forEach((w) => found.add(w));
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Map" })); });
      }
      unmount();
    }
    expect([...found]).toEqual([]);
  }, 120000);

  test("every fiche named as translated exists", () => {
    const known = new Set([...FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to])), ...OLD_PATHS]);
    for (const to of TRANSLATED) expect(known.has(to), to).toBe(true);
  });
});
