import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { computeRun, learnRun, LEARN_EPOCHS, NEURON_CHALLENGES, RATES, slopeRun, trialRun, type NeuronKnobs } from "./neuron";

const by = (id: string) => NEURON_CHALLENGES.find((c) => c.id === id)!;
const judge = (id: string, knobs: Partial<NeuronKnobs>) => by(id).judge({ ...by(id).broken, ...knobs });

describe("the data of the three parts", () => {
  test("what the neuron answers for one input, and where its sum is nothing", () => {
    expect(computeRun(2, -1, "relu")).toMatchObject({ z: 1, a: 1, zero: 0.5 });
    expect(computeRun(-2, -1, "identity")).toMatchObject({ z: -3, a: -3, zero: -0.5 });
    expect(computeRun(0, 1, "sigmoid").zero).toBeNull();
  });

  test("far on the wrong side, only the log-loss through a sigmoid still gives a slope", () => {
    expect(Math.abs(slopeRun(-8, "sigmoid-squared").delta)).toBeLessThan(0.001);
    expect(Math.abs(slopeRun(-8, "relu-squared").delta)).toBe(0);
    expect(Math.abs(slopeRun(-8, "sigmoid-log").delta)).toBeGreaterThan(0.999);
  });

  test("a small step creeps down, a very large one jumps up and down", () => {
    const slow = learnRun(RATES[0]);
    const wild = learnRun(RATES[RATES.length - 1]);
    const rises = (losses: number[]) => losses.filter((v, i) => i > 0 && v > losses[i - 1]).length;
    expect(slow.losses).toHaveLength(LEARN_EPOCHS + 1);
    expect(rises(slow.losses)).toBe(0);
    expect(rises(wild.losses)).toBeGreaterThan(10);
    expect(slow.losses[LEARN_EPOCHS]).toBeGreaterThan(slow.floor + 0.1);
    expect(learnRun(10).losses[LEARN_EPOCHS]).toBeLessThan(slow.floor + 0.002);
    for (const rate of RATES) for (const loss of learnRun(rate).losses) expect(loss).toBeGreaterThan(slow.floor - 1e-6);
  });

  test("the mistakes are counted at every pass", () => {
    const run = learnRun(1);
    expect(run.errors).toHaveLength(LEARN_EPOCHS + 1);
    expect(run.errors[LEARN_EPOCHS]).toBeLessThan(run.data.length / 4);
  });
});

describe("the three broken neurons", () => {
  test("each one starts broken, and says what goes wrong", () => {
    const state = untouched(NEURON_CHALLENGES);
    expect(NEURON_CHALLENGES.map((c) => c.id)).toEqual(["sure", "off", "origin"]);
    for (const c of NEURON_CHALLENGES) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("the tiny slope of the start is written in figures a reader can compare", () => {
    expect(judge("sure", {}).figures[1]).toEqual(["Pente de la perte au départ", "0,0009"]);
    expect(judge("sure", { sure: "log" }).figures[1]).toEqual(["Pente de la perte au départ", "0,7167"]);
  });

  test("sure and wrong: patience is not enough under the squared loss, the log-loss is", () => {
    expect(judge("sure", { sure: "longer" }).repaired).toBe(false);
    expect(judge("sure", { sure: "log" }).repaired).toBe(true);
  });

  test("a ReLU off everywhere stays off; started where some observations light it, it learns", () => {
    for (const start of [-2.5, -1.5, -1]) expect(judge("off", { start }).repaired).toBe(false);
    for (const start of [-0.9, -0.5, 0, 1]) expect(judge("off", { start }).repaired).toBe(true);
    expect(trialRun("off", by("off").broken).lit).toBe(0);
  });

  test("without a bias the line is held at the origin: neither time nor a longer step helps", () => {
    for (const origin of ["longer", "stride"] as const) expect(judge("origin", { origin }).repaired).toBe(false);
    expect(judge("origin", { origin: "bias" }).repaired).toBe(true);
  });
});
