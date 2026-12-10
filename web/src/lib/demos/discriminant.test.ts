import { describe, expect, test } from "vitest";
import { areaOfSecond, reprior, centroidField, ellipse, errorOf, estimate, fit, fresh, LAW, mahalanobis2, meanError, sample, shareInside, type Pt } from "./discriminant";

describe("the data", () => {
  test("they are drawn the same every time, inside the unit square, in two classes", () => {
    const a = sample("shared", 4, 30, 20);
    expect(sample("shared", 4, 30, 20)).toEqual(a);
    expect(a.filter((r) => r.y === 0)).toHaveLength(30);
    expect(a.filter((r) => r.y === 1)).toHaveLength(20);
    for (const r of a) expect(r.x.every((v) => v >= 0 && v <= 1)).toBe(true);
  });

  test("with many points, the estimated centres and covariances are the ones that made the data", () => {
    const rows = sample("shared", 9, 4000, 4000);
    const { mean, cov } = estimate(rows.filter((r) => r.y === 1).map((r) => [r.x[0], r.x[1]] as Pt));
    expect(Math.abs(mean[0] - LAW.shared.mean[1][0])).toBeLessThan(0.01);
    expect(Math.abs(mean[1] - LAW.shared.mean[1][1])).toBeLessThan(0.01);
    for (let i = 0; i < 3; i++) expect(Math.abs(cov[i] - LAW.shared.cov[1][i]), `entry ${i}`).toBeLessThan(0.0012);
  });
});

describe("the distance in units of a cloud", () => {
  test("it is the usual distance for a round cloud of variance 1, and counts a step along a long axis for less", () => {
    expect(mahalanobis2([3, 4], [0, 0], [1, 0, 1])).toBeCloseTo(25, 10);
    expect(mahalanobis2([2, 0], [0, 0], [4, 0, 1])).toBeCloseTo(1, 10);
    expect(mahalanobis2([0, 2], [0, 0], [4, 0, 1])).toBeCloseTo(4, 10);
  });

  test("the points of an ellipse k standard deviations out are all at k", () => {
    for (const k of [1, 2]) for (const p of ellipse([0.4, 0.5], [0.04, 0.012, 0.03], k)) expect(mahalanobis2(p, [0.4, 0.5], [0.04, 0.012, 0.03])).toBeCloseTo(k * k, 8);
  });

  test("about 86 % of a Gaussian cloud in the plane lies within two standard deviations, not 95 %", () => {
    expect(Math.abs(shareInside(sample("shared", 5, 3000, 3000), 1, 2) - (1 - Math.exp(-2)))).toBeLessThan(0.03);
  });
});

describe("the boundary", () => {
  const rows = sample("shared", 3, 60, 60);

  test("LDA's is a straight line: its field is affine, and QDA's is not", () => {
    const f = fit(rows, "lda").field;
    const [a, b] = [[0.2, 0.3], [0.7, 0.9]];
    expect(f([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])).toBeCloseTo((f(a) + f(b)) / 2, 10);
    const curved = fit(sample("different", 3, 60, 60), "qda").field;
    expect(Math.abs(curved([0.5, 0.5]) - (curved([0.2, 0.5]) + curved([0.8, 0.5])) / 2)).toBeGreaterThan(0.5);
  });

  test("with equal priors, LDA answers the class whose centre is nearer once distance is counted in units of the pooled cloud", () => {
    const model = fit(rows, "lda", "equal");
    const cov = model.covs[0];
    for (const p of [[0.2, 0.7], [0.5, 0.5], [0.8, 0.3], [0.45, 0.6]]) {
      const gap = mahalanobis2(p as Pt, model.means[0], cov) - mahalanobis2(p as Pt, model.means[1], cov);
      expect(Math.sign(model.field(p))).toBe(Math.sign(gap));
    }
  });

  test("giving a class another prior slides the boundary, and giving back the estimated one changes nothing", () => {
    const model = fit(rows, "lda");
    const same = reprior(model, model.priors[1]);
    for (const p of [[0.3, 0.4], [0.6, 0.7]]) expect(same.field(p)).toBeCloseTo(model.field(p), 10);
    expect(areaOfSecond(reprior(model, 0.8).field)).toBeGreaterThan(areaOfSecond(reprior(model, 0.2).field));
  });

  test("a larger prior for a class enlarges its zone", () => {
    const few = fit(sample("shared", 3, 108, 12), "lda");
    const many = fit(sample("shared", 3, 12, 108), "lda");
    const equal = fit(sample("shared", 3, 108, 12), "lda", "equal");
    expect(areaOfSecond(few.field)).toBeLessThan(areaOfSecond(equal.field));
    expect(areaOfSecond(equal.field)).toBeLessThan(areaOfSecond(many.field));
  });
});

describe("what each rule gets wrong on fresh points", () => {
  test("measuring in units of the cloud beats the nearest centre when the clouds are long and tilted, and QDA has nothing to add", () => {
    const train = sample("shared", 5, 1000, 1000);
    const test = fresh("shared", 1);
    const lda = errorOf(test, fit(train, "lda").field);
    expect(errorOf(test, centroidField(fit(train, "lda").means))).toBeGreaterThan(lda + 0.03);
    expect(Math.abs(errorOf(test, fit(train, "qda").field) - lda)).toBeLessThan(0.01);
  });

  test("when one cloud is small and round inside a large one, a straight boundary is lost and a curved one is not", () => {
    const train = sample("different", 5, 1000, 1000);
    const test = fresh("different", 1);
    expect(errorOf(test, fit(train, "lda").field)).toBeGreaterThan(0.28);
    expect(errorOf(test, fit(train, "qda").field)).toBeLessThan(0.22);
  });

  test("with few points, QDA's six covariance numbers are too many for the clouds that share a shape, and LDA does better", () => {
    expect(meanError("shared", "lda", 6, 30)).toBeLessThan(meanError("shared", "qda", 6, 30) - 0.025);
    expect(Math.abs(meanError("shared", "lda", 100, 30) - meanError("shared", "qda", 100, 30))).toBeLessThan(0.01);
  });

  test("with 90 % of the points in one class, equal priors answer the small class too often", () => {
    const train = sample("shared", 3, 108, 12);
    const test = fresh("shared", 1, 0.1);
    const estimated = errorOf(test, fit(train, "lda", "estimated").field);
    const equal = errorOf(test, fit(train, "lda", "equal").field);
    expect(estimated).toBeLessThan(0.1);
    expect(equal).toBeGreaterThan(0.1);
  });
});
