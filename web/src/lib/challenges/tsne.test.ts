import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { fitted, mapPieces, PLANE, TSNE_CHALLENGES, trialRun, unfoldRun, versusRun, type TsneKnobs } from "./tsne";

const by = (id: string) => TSNE_CHALLENGES.find((c) => c.id === id)!;
const judge = (id: string, knobs: Partial<TsneKnobs>) => by(id).judge({ ...by(id).broken, ...knobs });

describe("the data of the three parts", () => {
  test("a map is fitted into the unit square without being stretched", () => {
    expect(fitted([[0, 0], [10, 5]])).toEqual([[0, 0.25], [1, 0.75]]);
  });

  test("the clumps seen on a map are counted by their density", () => {
    const clump = (x: number) => Array.from({ length: 10 }, (_, i) => [x + (i % 5) * 0.001, i * 0.001]);
    expect(mapPieces([...clump(0), ...clump(1)]).pieces).toBe(2);
  });

  test("the first part looks at an uneven plane", () => {
    expect(PLANE.points).toHaveLength(57);
  });

  test("the map unfolds frame by frame, keeping more and more neighbours", () => {
    const run = unfoldRun(30);
    expect(run.frames).toHaveLength(51);
    expect(run.frames[0].kept).toBeLessThan(0.2);
    expect(run.frames[50].kept).toBeGreaterThan(0.6);
  });

  test("t-SNE keeps more neighbours than the PCA on every shape, but not always the order of the groups", () => {
    for (const shape of ["ten", "ball", "chain"] as const) {
      const run = versusRun(shape, 30);
      expect(run.kept.tsne).toBeGreaterThan(run.kept.pca);
    }
    expect(versusRun("ball", 30).order).toBeNull();
    expect(versusRun("chain", 5).order!.tsne).toBeLessThan(versusRun("chain", 5).order!.pca);
  });
});

describe("the three broken maps", () => {
  test("each one starts broken, and says what goes wrong", () => {
    const state = untouched(TSNE_CHALLENGES);
    expect(TSNE_CHALLENGES.map((c) => c.id)).toEqual(["pieces", "early", "order"]);
    for (const c of TSNE_CHALLENGES) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("too low a perplexity breaks three groups into many clumps, a higher one gathers them", () => {
    expect(trialRun("pieces", by("pieces").broken).pieces).toBeGreaterThan(8);
    expect(judge("pieces", { perplexity: 4 }).repaired).toBe(false);
    for (const perplexity of [8, 20, 50]) expect(judge("pieces", { perplexity }).repaired).toBe(true);
    expect(judge("pieces", { perplexity: 20 }).measure[1]).toBe("3");
  });

  test("stopped too early, the map has not unfolded yet", () => {
    expect(judge("early", { iterations: 100 }).repaired).toBe(false);
    expect(judge("early", { iterations: 130 }).repaired).toBe(false);
    for (const iterations of [150, 300, 500]) expect(judge("early", { iterations }).repaired).toBe(true);
  });

  test("the order of the groups is lost at a low perplexity, whatever the draw, and kept at a high one", () => {
    for (const seed of [1, 3, 6]) {
      expect(judge("order", { perplexity: 5, seed }).repaired).toBe(false);
      expect(judge("order", { perplexity: 30, seed }).repaired).toBe(true);
    }
  });
});
