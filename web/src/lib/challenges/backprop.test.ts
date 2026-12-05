import { describe, expect, test } from "vitest";
import { BACK_CHALLENGES, type BackKnobs } from "./backprop";

const find = (id: string) => BACK_CHALLENGES.find((c) => c.id === id)!;
const judged = (id: string, change: Partial<BackKnobs> = {}) => find(id).judge({ ...find(id).broken, ...change });
const repaired = (id: string, change: Partial<BackKnobs> = {}) => judged(id, change).repaired;

describe("the three mistakes in a backward pass", () => {
  test("every challenge starts with slopes that moving the weights contradicts", () => {
    expect(BACK_CHALLENGES.map((c) => c.id)).toEqual(["slope", "early", "reset"]);
    for (const c of BACK_CHALLENGES) {
      const verdict = c.judge(c.broken);
      expect(verdict.repaired, c.id).toBe(false);
      expect(verdict.measure[0], c.id).toBe("Écart avec la vérification");
      expect(verdict.status, c.id).toMatch(/^Pas encore : le retour et la mesure ne s’accordent pas/);
      expect(c.goal, c.id).toMatch(/un écart sous 10⁻⁶ de la plus grande pente mesurée, sur le deuxième mini-lot/);
    }
  });

  test("only the right choice repairs each one, at any step size", () => {
    for (const rate of [0.01, 0.03, 0.1, 0.3]) {
      expect(repaired("slope", { through: "slope", rate }), String(rate)).toBe(true);
      expect(repaired("slope", { through: "value", rate }), String(rate)).toBe(false);
      expect(repaired("slope", { rate }), String(rate)).toBe(false);
      expect(repaired("early", { when: "after", rate }), String(rate)).toBe(true);
      expect(repaired("early", { rate }), String(rate)).toBe(false);
      expect(repaired("reset", { reset: "batch", rate }), String(rate)).toBe(true);
      expect(repaired("reset", { reset: "epoch", rate }), String(rate)).toBe(false);
      expect(repaired("reset", { rate }), String(rate)).toBe(false);
    }
    expect(judged("early", { when: "after" }).status).toBe("Réparé : les pentes du retour sont celles qu’on mesure en bougeant chaque poids.");
  });

  test("the first story: g′ forgotten costs a loss many times higher", () => {
    expect(find("slope").story()).toContain("saute g′(z)");
    expect(find("slope").story()).toContain("une valeur 37 fois plus grande qu’avec le calcul juste");
  });

  test("the second story: the loss shows nothing, the check does", () => {
    const story = find("early").story();
    expect(story).toContain("La perte finit à 0,0014, et à 0,0014 avec le calcul juste");
    expect(story).toContain("un écart de 0,019");
  });

  test("the third story: worse than answering the same thing everywhere", () => {
    expect(find("reset").story()).toContain("au-dessus de celle d’une réponse toujours identique (0,098)");
    expect(judged("reset").status).toMatch(/moins bien que s’il répondait toujours pareil/);
  });

  test("a loss that looks fine, or better, does not make the slopes right", () => {
    const verdict = judged("reset", { reset: "epoch" });
    expect(verdict.status).toMatch(/la perte est pourtant 57 fois plus petite qu’avec le calcul juste/);
    expect(judged("early").status).toMatch(/la perte finit pourtant presque comme avec le calcul juste/);
    expect(judged("early", { rate: 0.3 }).status).toMatch(/la perte finit 1,8 fois plus grande qu’avec le calcul juste/);
    expect(judged("early").figures[0]).toEqual(["Perte, 10 dernières époques", "0,0014"]);
  });
});
