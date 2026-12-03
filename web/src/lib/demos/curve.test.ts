import { describe, expect, test } from "vitest";
import { MAX_DEGREE, reading, scores, startPoints, unseenPoints } from "./curve";

const curve = scores(startPoints(), unseenPoints());
const best = curve.reduce((a, b) => (b.test < a.test ? b : a));

describe("home regression demo", () => {
  test("one fit per degree, and more freedom never hurts on the points it was fitted to", () => {
    expect(curve.map((s) => s.degree)).toEqual(Array.from({ length: MAX_DEGREE }, (_, i) => i + 1));
    for (let i = 1; i < curve.length; i++) expect(curve[i].train).toBeLessThanOrEqual(curve[i - 1].train + 1e-9);
  });

  test("on new points, both a straight line and the most flexible curve do clearly worse than the best degree", () => {
    expect(best.degree).toBeGreaterThanOrEqual(3);
    expect(best.degree).toBeLessThanOrEqual(6);
    expect(curve[0].test).toBeGreaterThan(2 * best.test);
    expect(curve[MAX_DEGREE - 1].test).toBeGreaterThan(2 * best.test);
  });

  test("the reading names what is wrong with a degree", () => {
    expect(reading(curve, 1)).toBe("rigide");
    expect(reading(curve, best.degree)).toBe("juste");
    expect(reading(curve, MAX_DEGREE)).toBe("souple");
  });
});
