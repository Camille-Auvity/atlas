import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { FORWARD_CHALLENGES, piecesRun, thresholdRun, trialRun, type ForwardKnobs } from "./forward";

const by = (id: string) => FORWARD_CHALLENGES.find((c) => c.id === id)!;
const knobs = (id: string, set: Partial<ForwardKnobs>) => ({ ...by(id).broken, ...set });
const judge = (id: string, set: Partial<ForwardKnobs>) => by(id).judge(knobs(id, set));

describe("the data of the three parts", () => {
  test("the observations mistaken depend on where the output cuts the hidden plane", () => {
    expect(thresholdRun(0.6).wrong).toEqual([]);
    expect(thresholdRun(1.6).wrong).toHaveLength(20);
  });

  test("a random network has more flat pieces as it deepens, and a single one without activation", () => {
    const counts = [1, 2, 3, 4].map((layers) => piecesRun(layers, "relu").count);
    counts.slice(1).forEach((c, i) => expect(c).toBeGreaterThan(counts[i]));
    expect(piecesRun(4, "none").count).toBe(1);
    expect(piecesRun(4, "none").weights).toBe(piecesRun(4, "relu").weights);
  });
});

describe("the three broken passes", () => {
  test("each one starts broken, and says what goes wrong", () => {
    const state = untouched(FORWARD_CHALLENGES);
    expect(FORWARD_CHALLENGES.map((c) => c.id)).toEqual(["flat", "units", "final"]);
    for (const c of FORWARD_CHALLENGES) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("without activation, neither depth nor width part the corners; a ReLU does", () => {
    for (const flat of ["deeper", "wider"] as const) expect(judge("flat", { flat }).repaired).toBe(false);
    expect(judge("flat", { flat: "relu" }).repaired).toBe(true);
  });

  test("new observations must be brought to the scale of the training, not to their own", () => {
    const wrong = (units: ForwardKnobs["units"]) => trialRun("units", knobs("units", { units })).wrong.length;
    expect(wrong("own")).toBeGreaterThan(wrong("raw"));
    expect(judge("units", { units: "own" }).repaired).toBe(false);
    expect(judge("units", { units: "train" }).repaired).toBe(true);
  });

  test("a negative answer needs an output left as it is", () => {
    expect(judge("final", { final: "sigmoid" }).repaired).toBe(false);
    expect(judge("final", { final: "none" }).repaired).toBe(true);
    expect(judge("final", { final: "none" }).measure[1]).toBe("0,0003");
  });
});
