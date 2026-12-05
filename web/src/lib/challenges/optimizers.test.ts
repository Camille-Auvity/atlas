import { describe, expect, test } from "vitest";
import { gapText, MUCH, NOISY_ETAS, noiseRun, OPTIM_CHALLENGES, slowRun, valleyRun } from "./optimizers";

const find = (id: string) => OPTIM_CHALLENGES.find((c) => c.id === id)!;
const judged = (id: string, change: object = {}) => find(id).judge({ ...find(id).broken, ...change });
const repaired = (id: string, change: object = {}) => judged(id, change).repaired;

describe("the three broken optimisers", () => {
  test("every challenge starts broken", () => {
    expect(OPTIM_CHALLENGES.map((c) => c.id)).toEqual(["much", "slow", "noise"]);
    for (const c of OPTIM_CHALLENGES) expect(c.judge(c.broken).repaired, c.id).toBe(false);
  });

  test("too much momentum never settles; a middle amount arrives in time, none or too little does not", () => {
    expect(valleyRun(MUCH).steps).toBe(Infinity);
    expect(judged("much").measure[1]).toBe("jamais en 500 pas");
    for (const mu of [0.5, 0.6, 0.7]) expect(repaired("much", { mu }), String(mu)).toBe(true);
    for (const mu of [0, 0.3, 0.9, 0.95]) expect(repaired("much", { mu }), String(mu)).toBe(false);
    expect(judged("much", { mu: 0.9 }).status).toMatch(/trop de momentum/);
    expect(judged("much", { mu: 0 }).status).toMatch(/pas assez de momentum/);
    expect(find("much").story()).toContain("57 pas");
  });

  test("Adam at 0,001 walks too slowly to get there", () => {
    expect(slowRun(0.001).path).toHaveLength(501);
    expect(slowRun(0.001).path[500][0]).toBeCloseTo(-1.02, 1);
    for (const eta of [0.001, 0.003, 0.01, 0.02]) expect(repaired("slow", { eta }), String(eta)).toBe(false);
    for (const eta of [0.03, 0.1, 1]) expect(repaired("slow", { eta }), String(eta)).toBe(true);
    expect(find("slow").story()).toMatch(/0,48 des 2,5/);
    expect(judged("slow").status).toMatch(/en 500 pas/);
    expect(judged("slow", { eta: 0.02 }).status).toMatch(/306 pas/);
  });

  test("Adam swinging around the answer is not said to have walked too little", () => {
    expect(judged("slow", { eta: 0.7 }).measure[1]).toBe("jamais en 500 pas");
    expect(judged("slow", { eta: 0.7 }).status).toMatch(/tourne encore autour de la solution/);
    expect(judged("slow", { eta: 0.003 }).status).toMatch(/n’a parcouru que/);
  });

  test("a gap too small for three decimals is still told", () => {
    expect(gapText(0.00119)).toBe("0,0012");
    expect(gapText(0.00018)).toBe("0,00018");
    expect(gapText(0.0000001)).toBe("moins de 0,00001");
    expect(gapText(0.053)).toBe("0,053");
    expect(gapText(8300)).toBe("explose");
  });

  test("momentum in the noise blows up; a step several times smaller than without it cures it", () => {
    expect(judged("noise").measure[1]).toBe("explose");
    expect(repaired("noise", { eta: 0.002 })).toBe(true);
    expect(repaired("noise", { eta: 0.005 })).toBe(false);
    expect(repaired("noise", { mu: 0, eta: 0.01 })).toBe(true);
    expect(repaired("noise", { mu: 0 })).toBe(false);
    expect(NOISY_ETAS).toContain(find("noise").broken.eta);
    expect(noiseRun(find("noise").broken)).toHaveLength(11);
    expect(find("noise").story()).toMatch(/explose/);
    expect(judged("noise", { mu: 0 }).status).toMatch(/0,826/);
  });

  test("the verdict of a repair says so", () => {
    for (const [id, change] of [["much", { mu: 0.5 }], ["slow", { eta: 0.1 }], ["noise", { eta: 0.002 }]] as const) {
      expect(judged(id, change).status, id).toMatch(/^Réparé : /);
    }
  });
});
