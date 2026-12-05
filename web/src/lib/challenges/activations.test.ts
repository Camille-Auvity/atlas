import { describe, expect, test } from "vitest";
import { ACT_CHALLENGES, timesText } from "./activations";

const find = (id: string) => ACT_CHALLENGES.find((c) => c.id === id)!;
const judged = (id: string, change: object = {}) => find(id).judge({ ...find(id).broken, ...change });
const repaired = (id: string, change: object = {}) => judged(id, change).repaired;

describe("the three broken deep networks", () => {
  test("every challenge starts broken, answering the same thing everywhere", () => {
    expect(ACT_CHALLENGES.map((c) => c.id)).toEqual(["deep", "dead", "weights"]);
    for (const c of ACT_CHALLENGES) {
      const verdict = c.judge(c.broken);
      expect(verdict.repaired, c.id).toBe(false);
      expect(verdict.measure[1], c.id).toBe("55,5 %");
      expect(verdict.status, c.id).toMatch(/répondre « dehors » partout/);
    }
  });

  test("six sigmoid layers are repaired by another function, or on this draw by much larger starting weights", () => {
    expect(repaired("deep", { fn: "tanh" })).toBe(true);
    expect(repaired("deep", { fn: "relu" })).toBe(true);
    expect(repaired("deep", { fn: "relu", scale: Math.SQRT2 })).toBe(true);
    expect(repaired("deep", { scale: 6 })).toBe(true);
    expect(repaired("deep", { scale: 3 })).toBe(false);
    expect(repaired("deep", { fn: "relu", scale: 6 })).toBe(false);
    expect(find("deep").story()).toContain("350 fois plus petite");
  });

  test("the first story blames the depth, and shows one layer learning with the same settings", () => {
    expect(find("deep").broken).toEqual({ fn: "sigmoid", scale: 1, rate: 0.3 });
    expect(find("deep").story()).toContain("à η = 0,3");
    expect(find("deep").story()).toContain("Avec les mêmes réglages, une seule couche en classe bien 90,8 %");
    expect(find("dead").story()).toMatch(/un tirage des poids de départ qui tourne mal/);
  });

  test("the layer that dies is not revived by the step size, but by a leak or another function", () => {
    for (const rate of [0.01, 0.03, 0.1, 0.3]) expect(repaired("dead", { rate }), String(rate)).toBe(false);
    expect(repaired("dead", { fn: "leaky" })).toBe(true);
    expect(repaired("dead", { fn: "leaky", rate: 0.01 })).toBe(false);
    expect(repaired("dead", { fn: "tanh" })).toBe(true);
    expect(find("dead").story()).toContain("les 8 neurones de la dernière couche");
    expect(judged("dead").figures).toContainEqual(["Neurones jamais positifs, couche 6", "8 sur 8"]);
    expect(judged("dead", { fn: "tanh" }).figures.map((f) => f[0])).not.toContain("Neurones jamais positifs, couche 6");
  });

  test("starting weights can be too small, and too large", () => {
    for (const scale of [1, Math.SQRT2, 3]) expect(repaired("weights", { scale }), String(scale)).toBe(true);
    for (const scale of [0.2, 0.5, 6]) expect(repaired("weights", { scale }), String(scale)).toBe(false);
    expect(judged("weights", { scale: 6 }).status).toMatch(/il en faut 80/);
  });

  test("the figure judged is the average of the last ten epochs, and says so", () => {
    for (const c of ACT_CHALLENGES) {
      expect(c.goal, c.id).toMatch(/en moyenne sur les 10 dernières des 100 époques/);
      expect(c.judge(c.broken).measure[0], c.id).toBe("Points bien classés, 10 dernières époques");
    }
  });

  test("a repair says so", () => {
    for (const [id, change] of [["deep", { fn: "tanh" }], ["dead", { fn: "tanh" }], ["weights", { scale: 1 }]] as const) {
      expect(judged(id, change).status, id).toMatch(/^Réparé : /);
    }
  });

  test("how many times smaller or larger, in words", () => {
    expect(timesText(1.4e-6, 4.9e-4)).toBe("350 fois plus petite");
    expect(timesText(6.5e-2, 1e-2)).toBe("6,5 fois plus grande");
    expect(timesText(1.1e-2, 1.6e-2)).toBe("1,5 fois plus petite");
    expect(timesText(1e-3, 1.1e-3)).toBe("à peu près égale");
    expect(timesText(2.7e-13, 2e-4)).toBe("740 millions de fois plus petite");
  });

  test("large numbers are written the French way", () => {
    expect(timesText(1, 2.6e6)).toBe("2,6 millions de fois plus petite");
    expect(timesText(1, 1.02e6)).toBe("1 million de fois plus petite");
    expect(timesText(1.3e6, 1)).toBe("1,3 million de fois plus grande");
    expect(timesText(1, 2.3e9)).toBe("2,3 milliards de fois plus petite");
    expect(timesText(1, 2.8e5)).toMatch(/^280\s000 fois plus petite$/);
    expect(timesText(0, 1)).toBe("sans commune mesure");
    expect(timesText(0, 0)).toBe("sans commune mesure");
  });
});
