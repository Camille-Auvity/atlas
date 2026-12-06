import { describe, expect, test } from "vitest";
import { agreement } from "./kmeans";
import {
  aloneGroups, axes, bestOf, bic, chosen, collapsed, em, expectation, labelsOf, logDensity, maximisation, mixedGroups, parameters, selection, SHAPES,
  softAgainstHard, startAt, startFrom, TINY, unsure,
  type Component,
} from "./mixture";

const near = (a: number, b: number, digits = 6) => expect(a).toBeCloseTo(b, digits);
const round: Component = { weight: 1, mean: [0, 0], cov: [1, 0, 1] };

describe("a Gaussian component", () => {
  test("its log-density at the centre of a standard round component is minus log of two pi", () => {
    near(logDensity(round, [0, 0]), -Math.log(2 * Math.PI), 10);
    // One standard deviation off along x costs half a unit.
    near(logDensity(round, [1, 0]), -Math.log(2 * Math.PI) - 0.5, 10);
  });

  test("a stretched component gives the same density at the same number of standard deviations", () => {
    const wide: Component = { weight: 1, mean: [0, 0], cov: [4, 0, 1] };
    near(logDensity(wide, [2, 0]) - logDensity(wide, [0, 0]), -0.5, 10);
    near(logDensity(wide, [0, 1]) - logDensity(wide, [0, 0]), -0.5, 10);
  });

  test("its axes: the long and short standard deviations, and the tilt of the long one", () => {
    const stretched = axes({ weight: 1, mean: [0, 0], cov: [4, 0, 1] });
    near(stretched.long, 2);
    near(stretched.short, 1);
    near(stretched.angle, 0);
    // A covariance equal to the variance means the long axis leans at 45 degrees.
    const tilted = axes({ weight: 1, mean: [0, 0], cov: [2, 1, 2] });
    near(tilted.long, Math.sqrt(3));
    near(tilted.short, 1);
    near(tilted.angle, Math.PI / 4);
  });

  test("a component narrower than the collapse width is counted as sitting on a point", () => {
    expect(collapsed([round, { weight: 1, mean: [0, 0], cov: [1e-6, 0, 1e-6] }])).toBe(1);
    expect(collapsed([round])).toBe(0);
  });
});

describe("the two steps", () => {
  const apart: Component[] = [{ weight: 0.5, mean: [0, 0], cov: [1, 0, 1] }, { weight: 0.5, mean: [10, 0], cov: [1, 0, 1] }];

  test("every point's shares add up to one, and a point halfway shares itself equally", () => {
    const { resp } = expectation([[0, 0], [10, 0], [5, 0], [2, 1]], apart);
    for (const r of resp) near(r[0] + r[1], 1, 10);
    expect(resp[0][0]).toBeGreaterThan(0.999);
    expect(resp[1][1]).toBeGreaterThan(0.999);
    near(resp[2][0], 0.5, 10);
  });

  test("the log-likelihood is the log of the weighted densities, point by point", () => {
    const { loglik } = expectation([[0, 0]], apart);
    near(loglik, Math.log(0.5 * Math.exp(logDensity(apart[0], [0, 0])) + 0.5 * Math.exp(logDensity(apart[1], [0, 0]))), 10);
  });

  test("with each point owned by one component, the maximisation returns its weight, mean and covariance", () => {
    const points = [[0, 0], [2, 0], [0, 2], [2, 2], [10, 10], [12, 10]];
    const resp = points.map((_, i) => (i < 4 ? [1, 0] : [0, 1]));
    const [a, b] = maximisation(points, resp, apart, "full", 0);
    near(a.weight, 4 / 6);
    near(a.mean[0], 1);
    near(a.mean[1], 1);
    expect(a.cov).toEqual([1, 0, 1]);
    near(b.mean[0], 11);
    near(b.cov[0], 1);
    near(b.cov[2], 0);
  });

  test("the covariance kinds: spherical shares one variance, diagonal drops the covariance, the floor is added to each variance", () => {
    const points = [[0, 0], [4, 1], [0, 1], [4, 0]];
    const resp = points.map(() => [1, 0]);
    const full = maximisation(points, resp, apart, "full", 0)[0].cov;
    const diagonal = maximisation(points, resp, apart, "diagonal", 0)[0].cov;
    const spherical = maximisation(points, resp, apart, "spherical", 0)[0].cov;
    near(full[0], 4);
    near(full[2], 0.25);
    expect(diagonal).toEqual([4, 0, 0.25]);
    expect(spherical).toEqual([2.125, 0, 2.125]);
    expect(maximisation(points, resp, apart, "diagonal", 0.5)[0].cov).toEqual([4.5, 0, 0.75]);
  });

  test("a component that owns nothing keeps what it had", () => {
    const points = [[0, 0], [1, 1]];
    const [, kept] = maximisation(points, points.map(() => [1, 0]), apart, "full", 0);
    expect(kept).toBe(apart[1]);
  });
});

describe("the algorithm", () => {
  const cloud = mixedGroups(3);

  test("the log-likelihood never falls from one round to the next, and the algorithm stops by itself", () => {
    const fit = em(cloud.points, startAt(cloud.points, 3, 1));
    const logs = fit.frames.filter((f) => f.phase === "expect").map((f) => f.loglik!);
    expect(logs.length).toBeGreaterThan(2);
    logs.forEach((l, i) => { if (i > 0) expect(l).toBeGreaterThanOrEqual(logs[i - 1] - 1e-9); });
    expect(fit.rounds).toBeLessThan(200);
    expect(fit.loglik).toBeGreaterThanOrEqual(logs[logs.length - 1]);
  });

  test("the frames go start, then an E and an M for each round", () => {
    const fit = em(cloud.points, startAt(cloud.points, 3, 1));
    expect(fit.frames[0].phase).toBe("start");
    expect(fit.frames[0].resp).toBeNull();
    expect(fit.frames.slice(1).map((f) => f.phase)).toEqual(Array.from({ length: fit.rounds }, () => ["expect", "maximise"]).flat());
    expect(fit.frames[fit.frames.length - 1].round).toBe(fit.rounds);
  });

  test("the weights of the fitted components add up to one", () => {
    const fit = em(cloud.points, startAt(cloud.points, 3, 1));
    near(fit.comps.reduce((t, c) => t + c.weight, 0), 1, 10);
  });

  test("the same start gives the same fit", () => {
    expect(em(cloud.points, startAt(cloud.points, 3, 2)).loglik).toBe(em(cloud.points, startAt(cloud.points, 3, 2)).loglik);
  });

  test("starting components share their weight and are round", () => {
    const comps = startFrom([[0.1, 0.1], [0.5, 0.5], [0.9, 0.9]]);
    near(comps[0].weight, 1 / 3);
    expect(comps[1].cov[1]).toBe(0);
    expect(comps[1].cov[0]).toBe(comps[1].cov[2]);
  });

  test("three groups of different shape are found, with a few points left unsure where two touch", () => {
    const fit = bestOf(cloud.points, 3, "full", TINY, 10);
    expect(agreement(labelsOf(fit.resp), cloud.truth)).toBeGreaterThan(0.95);
    expect(unsure(fit.resp)).toBeGreaterThan(0);
    expect(unsure(fit.resp)).toBeLessThan(25);
  });

  test("a bad start stops on a poor fit that other starts beat by far", () => {
    const bad = em(cloud.points, startAt(cloud.points, 3, 16));
    const top = bestOf(cloud.points, 3, "full", TINY, 5, 16);
    expect(top.loglik).toBeGreaterThan(bad.loglik + 20);
    expect(bestOf(cloud.points, 3, "full", TINY, 1, 16).loglik).toBe(bad.loglik);
  });
});

describe("soft against hard", () => {
  test("two long bands: k-means cuts them across, a mixture with a shape per group does not", () => {
    const long = SHAPES.long.make(3);
    const sphere = softAgainstHard(long, 2, "spherical");
    const full = softAgainstHard(long, 2, "full");
    expect(sphere.kmeans).toBeLessThan(0.6);
    expect(full.kmeans).toBeLessThan(0.6);
    expect(full.mixture).toBeGreaterThan(0.97);
    expect(sphere.mixture).toBeLessThan(0.6);
  });

  test("a big group beside a small one: k-means takes from the big, a mixture does not", () => {
    const result = softAgainstHard(SHAPES.unequal.make(3), 2, "full");
    expect(result.kmeans).toBeLessThan(0.9);
    expect(result.mixture).toBeGreaterThan(0.97);
  });

  test("three touching groups: the mixture is at least as good as k-means", () => {
    const result = softAgainstHard(SHAPES.mixed.make(3), 3, "full");
    expect(result.mixture).toBeGreaterThan(result.kmeans);
  });
});

describe("choosing the number of components", () => {
  test("parameters: weights, means and covariances", () => {
    expect(parameters(3, "full")).toBe(17);
    expect(parameters(3, "diagonal")).toBe(14);
    expect(parameters(3, "spherical")).toBe(11);
    expect(parameters(1, "full")).toBe(5);
  });

  test("BIC charges each parameter the log of the sample size", () => {
    near(bic(100, 3, 190, "full"), -200 + 17 * Math.log(190), 10);
  });

  test("the log-likelihood keeps rising with k while BIC picks the three real groups", () => {
    const choices = selection(mixedGroups(3).points);
    choices.forEach((c, i) => { if (i > 0) expect(c.loglik).toBeGreaterThan(choices[i - 1].loglik - 0.5); });
    expect(choices[7].loglik).toBeGreaterThan(choices[2].loglik);
    expect(chosen(choices)).toBe(3);
    expect(choices[2].bic).toBeLessThan(choices[6].bic - 20);
  });
});

describe("a component that collapses", () => {
  const alone = aloneGroups(3);
  const start = startFrom([alone.points[0], alone.points[20], alone.points[40]]);

  test("one component sits on the stray point, narrow as the floor allows, and the likelihood rewards it", () => {
    const free = em(alone.points, start, "full", TINY);
    expect(collapsed(free.comps)).toBe(1);
    const held = em(alone.points, start, "full", 1e-3);
    expect(collapsed(held.comps)).toBe(0);
    expect(free.loglik).toBeGreaterThan(held.loglik);
  });

  test("a floor of a thousandth keeps the two real groups, a floor of a hundredth blurs them", () => {
    const real = alone.truth.slice(0, -1);
    const right = (floor: number) => {
      const f = em(alone.points, start, "full", floor);
      return agreement(labelsOf(f.resp).slice(0, -1), real);
    };
    expect(right(1e-3)).toBeGreaterThan(0.97);
    expect(right(1e-2)).toBeLessThan(0.97);
  });
});
