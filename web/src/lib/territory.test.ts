import { describe, expect, test } from "vitest";
import { FICHES } from "./catalog";
import { altitude, MAP, outline, rings, route, smooth, SPOTS, TERRITORIES } from "./territory";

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
});
