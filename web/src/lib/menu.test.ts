import { describe, expect, test } from "vitest";
import { FICHES, territoryPath, THEMES } from "./catalog";
import { MENU, search, themeOf } from "./menu";

describe("the menu's entries", () => {
  test("each theme lists the fiches that can be opened, in the order of the catalogue", () => {
    expect(MENU.map((m) => m.theme)).toEqual(THEMES);
    for (const { theme, fiches } of MENU) {
      const expected = FICHES.flatMap((f) => (f.theme === theme && f.status !== "bientot" ? [f.to] : []));
      expect(fiches.map((f) => f.to), theme).toEqual(expected);
    }
  });

  test("a page belongs to the theme that lists it, and an unknown page to none", () => {
    expect(themeOf("/lasso")).toBe("Pénalisation");
    expect(themeOf("/")).toBeUndefined();
    expect(themeOf("/inexistant")).toBeUndefined();
  });
});

describe("the search", () => {
  test("nothing typed, nothing listed", () => {
    expect(search("")).toEqual([]);
    expect(search("   ")).toEqual([]);
  });

  test("accents and capitals do not matter", () => {
    for (const typed of ["foret", "FORÊT", " forêt "]) expect(search(typed)[0].name, typed).toBe("Forêt aléatoire");
  });

  test("a name that starts with the words comes before one that only contains them", () => {
    const names = search("arbre").map((hit) => hit.name);
    expect(names[0]).toBe("Arbres");
    expect(names[1]).toBe("Arbre de décision");
    // « Forêt aléatoire » only speaks of trees in its description.
    expect(names.indexOf("Arbre de décision")).toBeLessThan(names.indexOf("Forêt aléatoire"));
  });

  test("a territory leads to its own page, a fiche to its own", () => {
    const [territory, fiche] = search("arbre");
    expect(territory.to).toBe(territoryPath("Arbres"));
    expect(fiche.to).toBe("/arbre-de-decision");
  });

  test("only what can be opened is found", () => {
    const openable = new Set([...THEMES.map(territoryPath), ...FICHES.flatMap((f) => (f.status === "bientot" ? [] : [f.to]))]);
    for (const typed of ["a", "e", "r", "ridge", "réseau", "texte"]) for (const hit of search(typed)) expect(openable.has(hit.to), `${typed}: ${hit.name}`).toBe(true);
  });

  test("a word nobody uses finds nothing, and the list stays short", () => {
    expect(search("zzzzqq")).toEqual([]);
    expect(search("e").length).toBeLessThanOrEqual(10);
  });
});
