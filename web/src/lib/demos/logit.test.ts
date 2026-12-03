import { expect, test } from "vitest";
import { confusion, COURSE, linearProbability, logLikelihood, newtonPath, probability, rareSample, recessionSample, separableSample } from "./logit";

const obs = recessionSample(3, 80);
const path = newtonPath(obs, { b0: 0, b1: 0 }, 30);
const best = path[path.length - 1];

test("the course model gives the probabilities of the course table", () => {
  expect(Math.round(probability(COURSE, 2) * 100)).toBe(4);
  expect(Math.round(probability(COURSE, 0) * 100)).toBe(25);
  expect(Math.round(probability(COURSE, -1) * 100)).toBe(49);
});

test("at the maximum likelihood estimate the score vanishes", () => {
  expect(obs.reduce((s, o) => s + o.y - probability(best, o.s), 0)).toBeCloseTo(0, 3);
  expect(obs.reduce((s, o) => s + (o.y - probability(best, o.s)) * o.s, 0)).toBeCloseTo(0, 3);
});

test("each Newton step raises the likelihood, even from a poor start", () => {
  for (const start of [{ b0: 0, b1: 0 }, { b0: 5, b1: 5 }, { b0: -5, b1: 4 }]) {
    const steps = newtonPath(obs, start, 30);
    steps.slice(1).forEach((m, i) => expect(logLikelihood(obs, m)).toBeGreaterThanOrEqual(logLikelihood(obs, steps[i])));
    expect(steps[steps.length - 1].b1).toBeCloseTo(best.b1, 2);
  }
});

test("under perfect separation the coefficients never settle", () => {
  const split = separableSample(3, 40);
  const short = newtonPath(split, { b0: 0, b1: 0 }, 10);
  const long = newtonPath(split, { b0: 0, b1: 0 }, 25);
  expect(long.length).toBeGreaterThan(short.length);
  expect(Math.abs(long[long.length - 1].b1)).toBeGreaterThan(Math.abs(short[short.length - 1].b1) + 3);
});

test("lowering the threshold catches more events and raises more false alarms", () => {
  const strict = confusion(obs, best, 0.5);
  const loose = confusion(obs, best, 0.15);
  expect(loose.caught).toBeGreaterThanOrEqual(strict.caught);
  expect(loose.falseAlarms).toBeGreaterThanOrEqual(strict.falseAlarms);
  expect(strict.caught + strict.missed + strict.falseAlarms + strict.quiet).toBe(obs.length);
});

test("OLS on a 0/1 target leaves the unit interval", () => {
  expect(linearProbability(obs).outside).toBeGreaterThan(0);
});

test("the rare sample has fewer events", () => {
  const count = (list: typeof obs) => list.filter((o) => o.y === 1).length;
  expect(count(rareSample(3, 80))).toBeLessThan(count(obs) / 2);
});
