import { describe, expect, test } from "vitest";
import { FICHES } from "./catalog";
import { altitude, frame, MAP, neighbours, outline, rings, route, smooth, SPOTS, TERRITORIES } from "./territory";

describe("the map of the fiches", () => {
  test("every fiche has a spot, inside its own territory and no other", () => {
    for (const fiche of FICHES) {
      const [x, y] = SPOTS[fiche.name].at;
      const inside = (theme: keyof typeof TERRITORIES) => {
        const { centre, rx, ry } = TERRITORIES[theme];
        return ((x - centre[0]) / rx) ** 2 + ((y - centre[1]) / ry) ** 2;
      };
      expect(inside(fiche.theme), fiche.name).toBeLessThan(0.8);
      for (const other of Object.keys(TERRITORIES) as (keyof typeof TERRITORIES)[]) {
        if (other !== fiche.theme) expect(inside(other), `${fiche.name} in ${other}`).toBeGreaterThan(1.2);
      }
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(MAP.width);
      expect(y).toBeLessThan(MAP.height);
    }
  });

  test("the four classifiers share a territory of their own, walked in a row between the trees and the networks", () => {
    const route_ = FICHES.map((f) => f.name);
    const at = route_.indexOf("k plus proches voisins");
    expect(route_.slice(at - 1, at + 5)).toEqual(["Boosting", "k plus proches voisins", "Bayes naïf", "Vecteurs de support (SVM)", "Softmax", "Descente de gradient"]);
    expect(FICHES.filter((f) => f.theme === "Classification").map((f) => f.name)).toEqual(route_.slice(at, at + 4));
  });

  test("two fiches never share a spot", () => {
    const spots = FICHES.map((f) => SPOTS[f.name].at.join(","));
    expect(new Set(spots).size).toBe(FICHES.length);
  });

  test("a territory is always drawn the same, in four nested closed lines", () => {
    expect(rings("Arbres")).toEqual(rings("Arbres"));
    expect(rings("Arbres")).toHaveLength(4);
    for (const line of rings("Réseaux")) expect(line).toMatch(/^M.*Z$/);
    expect(outline("Arbres")).toHaveLength(10);
  });

  test("the route starts at the first fiche and ends at the last", () => {
    const d = route();
    const [first, last] = [SPOTS[FICHES[0].name].at, SPOTS[FICHES[FICHES.length - 1].name].at];
    expect(d.startsWith(`M${first[0].toFixed(1)} ${first[1].toFixed(1)}`)).toBe(true);
    expect(d.endsWith(`${last[0].toFixed(1)} ${last[1].toFixed(1)}`)).toBe(true);
    expect(smooth([[0, 0], [10, 0], [10, 10]], false).match(/C/g)).toHaveLength(2);
  });

  test("a harder fiche stands higher", () => {
    expect([altitude("Débutant"), altitude("Intermédiaire"), altitude("Avancé")]).toEqual([0, 1, 2]);
  });

  test("the frame of a territory holds all its fiches", () => {
    for (const fiche of FICHES) {
      const [x, y, w, h] = frame(fiche.theme).split(" ").map(Number);
      const [px, py] = SPOTS[fiche.name].at;
      expect(px, fiche.name).toBeGreaterThan(x);
      expect(px, fiche.name).toBeLessThan(x + w);
      expect(py, fiche.name).toBeGreaterThan(y);
      expect(py, fiche.name).toBeLessThan(y + h);
    }
  });

  test("the first fiche has nothing before it, the last nothing after, the others both", () => {
    expect(neighbours(FICHES[0].name)).toEqual({ before: null, after: FICHES[1] });
    expect(neighbours(FICHES[FICHES.length - 1].name).after).toBeNull();
    expect(neighbours("Ridge (L2)").before?.name).toBe("Courbe ROC et AUC");
    expect(neighbours("Ridge (L2)").after?.name).toBe("LASSO (L1)");
    expect(neighbours("Courbe ROC et AUC").before?.name).toBe("Précision, rappel et F1");
  });
});
