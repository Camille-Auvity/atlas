import { describe, expect, test } from "vitest";
import {
  baselineRule, bestLine, DEGREES, errorMap, fitFamily, knobs, lineError, lineOf, makeHomes, newHomes, NEW_COUNT, NOISE, predict, rmse,
  SIZES, SLOPE_RANGE, snapped, START_RANGE, trainHomes, TRAIN_COUNT, trial, truth, view,
} from "./model";

const near = (a: number, b: number, digits = 6) => expect(a).toBeCloseTo(b, digits);

describe("the flats", () => {
  test("surfaces spread over the range, one per slice, and the same flats come back each time", () => {
    const homes = makeHomes(1, 14, NOISE);
    expect(homes).toHaveLength(14);
    homes.forEach((h, i) => {
      const slice = (SIZES[1] - SIZES[0]) / 14;
      expect(h.size).toBeGreaterThanOrEqual(SIZES[0] + i * slice);
      expect(h.size).toBeLessThanOrEqual(SIZES[0] + (i + 1) * slice);
    });
    expect(makeHomes(1, 14, NOISE)).toEqual(homes);
  });

  test("a different noise keeps the same flats and only scales how far each rent is from the real law", () => {
    const calm = makeHomes(1, 14, 20);
    const loud = makeHomes(1, 14, 60);
    calm.forEach((h, i) => {
      expect(loud[i].size).toBe(h.size);
      expect(loud[i].street).toBe(h.street);
      near((loud[i].rent - truth(h.size)) / 3, h.rent - truth(h.size), 6);
    });
  });

  test("the real rent rises with the surface, but less than in proportion: the rent per square metre falls", () => {
    expect(truth(95)).toBeGreaterThan(truth(25));
    expect(truth(95) / 95).toBeLessThan(truth(25) / 25);
  });

  test("the training flats are a handful, the new ones a few hundred, drawn apart", () => {
    expect(trainHomes()).toHaveLength(TRAIN_COUNT);
    expect(newHomes()).toHaveLength(NEW_COUNT);
    expect(newHomes()[0]).not.toEqual(trainHomes()[0]);
  });

  test("a model is shown the information it is given and the rent to guess", () => {
    const [home] = makeHomes(1, 2, NOISE);
    expect(view([home])).toEqual([{ x: home.size, y: home.rent }]);
    expect(view([home], "street")).toEqual([{ x: home.street, y: home.rent }]);
  });
});

describe("a line and its two knobs", () => {
  test("on points that lie exactly on a line, the best line is that line", () => {
    const points = [0, 1, 2, 3].map((x) => ({ x, y: 5 * x + 7 }));
    const line = bestLine(points);
    near(line.slope, 5);
    near(line.start, 7);
  });

  test("no other setting of the two knobs does better on the flats it was made on", () => {
    const points = view(trainHomes());
    const line = bestLine(points);
    const best = rmse(lineOf(line), points);
    for (const [ds, db] of [[0.1, 0], [-0.1, 0], [0, 5], [0, -5], [0.1, -6], [-0.1, 6]]) {
      expect(rmse(lineOf({ slope: line.slope + ds, start: line.start + db }), points)).toBeGreaterThan(best);
    }
  });

  test("the number of knobs of each family", () => {
    expect(DEGREES.map(knobs)).toEqual([1, 2, 3, 8]);
  });

  test("a constant knob is found by averaging, and is the same answer for every surface", () => {
    const points = view(trainHomes());
    const rule = fitFamily(points, 0);
    near(rule(30), points.reduce((s, p) => s + p.y, 0) / points.length);
    expect(rule(30)).toBe(rule(90));
    expect(baselineRule(points)(50)).toBe(rule(50));
  });
});

describe("families of rules", () => {
  test("the more knobs, the smaller the error on the flats the knobs were found on", () => {
    const errors = DEGREES.map((d) => trial(d).train);
    errors.forEach((e, i) => { if (i > 0) expect(e).toBeLessThanOrEqual(errors[i - 1] + 1e-9); });
    expect(errors[0]).toBeGreaterThan(3 * errors[1]);
  });

  test("eight knobs on fourteen flats follow the noise itself: far smaller on those flats, worse on new ones", () => {
    const line = trial(1);
    const curve = trial(7);
    expect(curve.train).toBeLessThan(line.train / 1.5);
    expect(curve.fresh).toBeGreaterThan(line.fresh * 1.2);
  });

  test("on new flats a line is close to the noise itself, a constant is far from it", () => {
    expect(trial(1).fresh).toBeLessThan(1.15 * NOISE);
    expect(trial(0).fresh).toBeGreaterThan(2.5 * NOISE);
  });

  test("the constant is its own baseline", () => {
    const t = trial(0);
    expect(t.fresh).toBe(t.baseline);
  });

  test("the simplest answer is the same whatever rule is judged against it", () => {
    expect(trial(1).baseline).toBe(trial(7).baseline);
    expect(trial(1).baselineTrain).toBe(trial(7).baselineTrain);
  });

  test("the simplest answer is judged on the flats it was averaged from and on new ones", () => {
    const t = trial(0);
    expect(t.train).toBe(t.baselineTrain);
    expect(t.baselineTrain).toBeGreaterThan(0);
  });

  test("more noise in the rents means a larger error on new flats", () => {
    expect(trial(1, "size", 20).fresh).toBeLessThan(trial(1, "size", 60).fresh);
    expect(trial(1, "size", 60).fresh).toBeLessThan(trial(1, "size", 240).fresh);
  });
});

describe("information that does not help", () => {
  test("a line on the street number does no better than always answering the mean", () => {
    const t = trial(1, "street");
    expect(t.fresh).toBeGreaterThan(t.baseline * 0.98);
  });

  test("a curve with eight knobs on the street number does far worse than the mean on new flats, and looks better on the old", () => {
    const t = trial(7, "street");
    expect(t.fresh).toBeGreaterThan(1.8 * t.baseline);
    expect(t.train).toBeLessThan(t.baseline);
  });

  test("the surface is worth using: a line on it halves the error of the mean", () => {
    const t = trial(1);
    expect(t.fresh).toBeLessThan(0.5 * t.baseline);
  });
});

describe("turning the knobs by hand", () => {
  const best = bestLine(view(trainHomes()));
  const floor = lineError(best);

  test("the snapped best line sits on the sliders and loses almost nothing", () => {
    const s = snapped(best);
    near((s.slope * 10) % 1, 0, 6);
    near((s.start / START_RANGE.step) % 1, 0, 6);
    expect(lineError(s)).toBeLessThan(floor * 1.02);
  });

  test("the sliders reach the best line", () => {
    expect(best.slope).toBeGreaterThan(SLOPE_RANGE.min);
    expect(best.slope).toBeLessThan(SLOPE_RANGE.max);
    expect(best.start).toBeGreaterThan(START_RANGE.min);
    expect(best.start).toBeLessThan(START_RANGE.max);
  });

  test("the two knobs hold each other: a steeper line needs a lower start to keep the error", () => {
    const points = view(trainHomes());
    const meanX = points.reduce((s, p) => s + p.x, 0) / points.length;
    const steeper = lineError({ slope: best.slope + 1, start: best.start });
    // The valley runs through the middle of the cloud: the line keeps passing through the mean flat.
    const together = lineError({ slope: best.slope + 1, start: best.start - meanX });
    expect(steeper).toBeGreaterThan(1.5 * floor);
    expect(together).toBeLessThan(1.2 * floor);
  });

  test("the map of errors has its lowest cell next to the best line", () => {
    const cells = 40;
    const map = errorMap(cells);
    expect(map).toHaveLength(cells);
    let at = { row: 0, col: 0 };
    map.forEach((row, r) => row.forEach((e, c) => { if (e < map[at.row][at.col]) at = { row: r, col: c }; }));
    const cell = (range: { min: number; max: number }, i: number) => range.min + ((range.max - range.min) * (i + 0.5)) / cells;
    expect(Math.abs(cell(SLOPE_RANGE, at.col) - best.slope)).toBeLessThan((SLOPE_RANGE.max - SLOPE_RANGE.min) / cells);
    expect(Math.abs(cell(START_RANGE, at.row) - best.start)).toBeLessThan(2 * (START_RANGE.max - START_RANGE.min) / cells);
  });
});

describe("a case beyond the cases seen", () => {
  test("inside the surfaces seen, a line says what such flats rent for, to within a tenth", () => {
    const p = predict(1, 60);
    expect(p.inside).toBe(true);
    expect(Math.abs(p.said - p.real) / p.real).toBeLessThan(0.1);
  });

  test("the real rent is the law the flats were drawn from, never the rule's own answer", () => {
    expect(predict(7, 60).real).toBe(truth(60));
    expect(predict(0, 60).said).not.toBe(truth(60));
  });

  test("the edges of the surfaces seen count as inside, and one step beyond as outside", () => {
    expect(predict(1, SIZES[0]).inside).toBe(true);
    expect(predict(1, SIZES[1]).inside).toBe(true);
    expect(predict(1, SIZES[1] + 5).inside).toBe(false);
    expect(predict(1, SIZES[0] - 5).inside).toBe(false);
  });

  test("a constant says the same thing everywhere, so it ends up far from the rent of big flats", () => {
    const p = predict(0, 200);
    expect(p.said).toBe(predict(0, 30).said);
    expect(p.real - p.said).toBeGreaterThan(500);
  });

  test("a line drifts away from the real rent the further it is asked, and a curve of eight knobs breaks down", () => {
    const miss = (size: number) => Math.abs(predict(1, size).said - predict(1, size).real);
    expect(miss(200)).toBeGreaterThan(miss(120));
    expect(miss(120)).toBeGreaterThan(miss(70));
    expect(Math.abs(predict(7, 160).said)).toBeGreaterThan(10 * predict(7, 160).real);
  });
});
