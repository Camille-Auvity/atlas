import { describe, expect, test } from "vitest";
import { FICHES, THEMES } from "./catalog";
import {
  altitude, CAPACITY, contours, countAt, field, MAP, MARK, markScale, miniature, neighbours, neighbourThemes, outlineOf, place,
  sized, smooth, viewBoxOf, WORLD, wrapName, type Shape,
} from "./territory";

const norm = (x: number, y: number, { centre, rx, ry }: Shape) => ((x - centre[0]) / rx) ** 2 + ((y - centre[1]) / ry) ** 2;

describe("a territory seen up close", () => {
  // A point, its rings above and its name of up to three lines below.
  const cells = (n: number) => place(n).map(([x, y]) => ({ x, y, left: x - 69, right: x + 69, top: y - 21, bottom: y + 66 }));

  test("1 to 24 fiches are placed without covering one another, inside the frame and the coast", () => {
    for (let n = 1; n <= CAPACITY; n++) {
      const all = cells(n);
      expect(all).toHaveLength(n);
      all.forEach((a, i) => {
        expect(a.left).toBeGreaterThanOrEqual(0);
        expect(a.right).toBeLessThanOrEqual(MAP.width);
        expect(a.top).toBeGreaterThanOrEqual(0);
        expect(a.bottom).toBeLessThanOrEqual(MAP.height);
        expect(norm(a.x, a.y, field("Réseaux"))).toBeLessThan(0.9);
        all.slice(i + 1).forEach((b) => expect(Math.abs(a.x - b.x) >= 137.9 || Math.abs(a.y - b.y) >= 87, `${n} fiches`).toBe(true));
      });
      expect(place(n)).toEqual(place(n));
    }
  });

  test("a theme too full says to split it", () => {
    expect(() => place(CAPACITY + 1)).toThrow(/divisez le thème/);
    expect(place(0)).toEqual([]);
  });

  test("every theme of the catalogue fits", () => {
    for (const theme of THEMES) expect(FICHES.filter((f) => f.theme === theme).length, `divisez « ${theme} »`).toBeLessThanOrEqual(CAPACITY);
  });

  test("every name wraps into three lines of sixteen characters at most", () => {
    for (const f of FICHES) {
      const lines = wrapName(f.name);
      expect(lines.length, f.name).toBeLessThanOrEqual(3);
      for (const line of lines) expect(line.length, f.name).toBeLessThanOrEqual(16);
      expect(lines.join(" ")).toBe(f.name);
    }
  });
});

describe("the territories seen from afar", () => {
  test("a territory grows with its fiches, up to its own maximum", () => {
    expect(sized("Texte", 2).rx).toBeLessThan(sized("Texte", 8).rx);
    expect(sized("Texte", 2).ry).toBeLessThan(sized("Texte", 8).ry);
    expect(sized("Texte", CAPACITY).rx).toBe(WORLD["Texte"].rx);
    expect(sized("Texte", 40).rx).toBe(WORLD["Texte"].rx);
    expect(sized("Texte", 8).centre).toEqual(WORLD["Texte"].centre);
  });

  test("even full, no two territories overlap, no name falls on another, and all stay on the map", () => {
    for (const a of THEMES) {
      const { centre: [cx, cy], rx, ry } = WORLD[a];
      expect(cx - rx * 1.02, a).toBeGreaterThanOrEqual(0);
      expect(cx + rx * 1.02, a).toBeLessThanOrEqual(MAP.width);
      expect(cy + ry * 1.02, a).toBeLessThanOrEqual(MAP.height);
      expect(cy - ry - 24, a).toBeGreaterThanOrEqual(0);
      for (const b of THEMES) {
        if (a === b) continue;
        for (let k = 0; k < 64; k++) {
          const angle = (2 * Math.PI * k) / 64;
          expect(norm(cx + Math.cos(angle) * rx * 1.02, cy + Math.sin(angle) * ry * 1.02, WORLD[b]), `${a} sur ${b}`).toBeGreaterThanOrEqual(1);
        }
        const other = WORLD[b];
        for (let dx = -85; dx <= 85; dx += 17) {
          expect(norm(other.centre[0] + dx, other.centre[1] - other.ry - 15, WORLD[a]), `nom de ${b} sur ${a}`).toBeGreaterThanOrEqual(1);
        }
      }
    }
  });

  test("the route goes from each territory to the next without passing over another, or crossing itself", () => {
    const legs = THEMES.slice(1).map((to, i) => ({ from: THEMES[i], to, a: WORLD[THEMES[i]].centre, b: WORLD[to].centre }));
    const turn = (a: number[], b: number[], c: number[]) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    legs.forEach((leg, i) => {
      for (let k = 0; k <= 100; k++) {
        const [x, y] = [0, 1].map((d) => leg.a[d] + ((leg.b[d] - leg.a[d]) * k) / 100);
        for (const other of THEMES) {
          if (other !== leg.from && other !== leg.to) expect(norm(x, y, WORLD[other]), `${leg.from} → ${leg.to} passe sur ${other}`).toBeGreaterThanOrEqual(1);
        }
      }
      for (const far of legs.slice(i + 2)) {
        const crossed = turn(leg.a, leg.b, far.a) !== turn(leg.a, leg.b, far.b) && turn(far.a, far.b, leg.a) !== turn(far.a, far.b, leg.b);
        expect(crossed, `${leg.from} → ${leg.to} croise ${far.from} → ${far.to}`).toBe(false);
      }
    });
  });

  test("from afar, up to 24 fiches, no ring covers another or the count written beneath them", () => {
    const inside = (outline: [number, number][], x: number, y: number) =>
      outline.reduce((odd, [ax, ay], i) => {
        const [bx, by] = outline[(i + 1) % outline.length];
        return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !odd : odd;
      }, false);
    for (const theme of THEMES) {
      for (let n = 1; n <= CAPACITY; n++) {
        const shape = sized(theme, n);
        const points = miniature(theme, n);
        const scale = markScale(points);
        const [cx, baseline] = countAt(shape);
        const where = `${theme}, ${n} fiches`;
        expect(scale, where).toBeGreaterThanOrEqual(0.6);
        // "24 fiches" in 13 units of type: 29 either side, 10 above the line, 3 below.
        for (const [dx, dy] of [[-29, -10], [29, -10], [-29, 3], [29, 3]]) {
          expect(inside(outlineOf(shape), cx + dx, baseline + dy), `${where} : compte hors de la côte`).toBe(true);
        }
        points.forEach(([x, y], i) => {
          expect(y + MARK.ring * scale, `${where} : anneau sur le compte`).toBeLessThanOrEqual(baseline - 10);
          expect(inside(outlineOf(shape), x, y), where).toBe(true);
          for (const [u, v] of points.slice(i + 1)) expect(Math.hypot(x - u, y - v), where).toBeGreaterThanOrEqual(2 * MARK.ring * scale - 0.01);
        });
      }
    }
  });

  test("the miniature of a territory stays inside it, one point per fiche", () => {
    for (let n = 0; n <= CAPACITY; n++) {
      const points = miniature("Arbres", n);
      expect(points).toHaveLength(n);
      for (const [x, y] of points) expect(norm(x, y, sized("Arbres", n))).toBeLessThan(0.7);
    }
  });

  test("a shape is drawn in four closed lines, always the same, and framed with a margin", () => {
    expect(contours(WORLD["Réseaux"])).toEqual(contours(WORLD["Réseaux"]));
    expect(contours(WORLD["Réseaux"])).toHaveLength(4);
    for (const line of contours(field("Réseaux"))) expect(line).toMatch(/^M.*Z$/);
    expect(outlineOf(field("Réseaux"))).toHaveLength(10);
    for (const [x, y] of outlineOf(field("Réseaux"))) expect(norm(x, y, field("Réseaux"))).toBeGreaterThanOrEqual(0.9);
    expect(viewBoxOf({ centre: [100, 50], rx: 30, ry: 20, seed: 1 })).toBe("58 18 84 64");
  });

  test("each territory knows the one before and the one after it", () => {
    expect(neighbourThemes("Fondations")).toEqual({ before: null, after: "Régression" });
    expect(neighbourThemes("Réseaux")).toEqual({ before: "Classification", after: "Non supervisé" });
    expect(neighbourThemes("Texte")).toEqual({ before: "Non supervisé", after: null });
  });
});

describe("the route through the fiches", () => {
  test("the classifiers and their comparison share a territory of their own, walked in a row between the trees and the networks", () => {
    const route_ = FICHES.map((f) => f.name);
    const at = route_.indexOf("k plus proches voisins");
    expect(route_.slice(at - 1, at + 8)).toEqual(["Gradient boosting", "k plus proches voisins", "Bayes naïf", "Analyse discriminante (LDA et QDA)", "Vecteurs de support (SVM)", "SVM à noyau", "Softmax", "Frontières de décision", "Descente de gradient"]);
    expect(FICHES.filter((f) => f.theme === "Classification").map((f) => f.name)).toEqual(route_.slice(at, at + 7));
  });

  test("an open curve through three points is two arcs", () => {
    expect(smooth([[0, 0], [10, 0], [10, 10]], false).match(/C/g)).toHaveLength(2);
  });

  test("a harder fiche stands higher", () => {
    expect([altitude("Débutant"), altitude("Intermédiaire"), altitude("Avancé")]).toEqual([0, 1, 2]);
  });

  test("the first fiche has nothing before it, the last nothing after, the others both", () => {
    expect(neighbours(FICHES[0].name)).toEqual({ before: null, after: FICHES[1] });
    expect(neighbours(FICHES[FICHES.length - 1].name).after).toBeNull();
    expect(neighbours("Ridge (L2)").before?.name).toBe("Courbe ROC et AUC");
    expect(neighbours("Ridge (L2)").after?.name).toBe("LASSO (L1)");
    expect(neighbours("Courbe ROC et AUC").before?.name).toBe("Précision, rappel et F1");
  });
});
