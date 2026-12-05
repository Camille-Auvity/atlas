import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { orderKept } from "../demos/tsne";
import { clumpRadius, duelRun, graphOf, layoutRun, trialRun, UMAP_CHALLENGES, type UmapKnobs } from "./umap";

const by = (id: string) => UMAP_CHALLENGES.find((c) => c.id === id)!;
const judge = (id: string, knobs: Partial<UmapKnobs>) => by(id).judge({ ...by(id).broken, ...knobs });

describe("the data of the three parts", () => {
  test("the radius of a clump is the typical distance of its points to its centre", () => {
    expect(clumpRadius([[0, 0], [2, 0], [1, 0], [10, 0], [10, 4], [10, 2]], [0, 0, 0, 1, 1, 1])).toBeCloseTo(1.5, 12);
  });

  test("the graph of the plane falls apart with few neighbours", () => {
    expect(graphOf(3).pieces).toBeGreaterThan(1);
    expect(graphOf(10).pieces).toBe(1);
    expect(graphOf(10).links.length).toBeGreaterThan(graphOf(3).links.length);
  });

  test("the layout goes frame by frame and ends with most neighbours kept", () => {
    const run = layoutRun(15, 0.1);
    expect(run.frames).toHaveLength(31);
    expect(run.frames[30].kept).toBeGreaterThan(run.frames[0].kept + 0.2);
  });

  test("the order of the chain is judged on three draws, and the map shown is the median one", () => {
    const { draws, order, map, cloud } = trialRun("order", { neighbours: 20, minDist: 0.1 });
    expect(draws).toHaveLength(3);
    expect(new Set(draws).size).toBe(3);
    expect(order).toBe([...draws].sort((a, b) => a - b)[1]);
    expect(orderKept(cloud.points, map, cloud.truth)).toBe(order);
  });

  test("beside t-SNE, the figures are those of both maps", () => {
    const run = duelRun("chain", 15);
    expect(run.kept.umap).toBeGreaterThan(0.4);
    expect(run.order!.tsne).toBeGreaterThan(run.order!.umap);
    expect(duelRun("ball", 15).order).toBeNull();
  });
});

describe("the three broken maps", () => {
  test("each one starts broken, and says what goes wrong", () => {
    const state = untouched(UMAP_CHALLENGES);
    expect(UMAP_CHALLENGES.map((c) => c.id)).toEqual(["crumbs", "piled", "order"]);
    for (const c of UMAP_CHALLENGES) {
      const verdict = c.judge(state.knobs[c.id]);
      expect(verdict.repaired).toBe(false);
      expect(verdict.status).toMatch(/^Pas encore : .*\.$/);
      expect(c.story().endsWith(".")).toBe(true);
    }
  });

  test("with two neighbours the graph is in crumbs, with more the five groups appear", () => {
    expect(Number(judge("crumbs", {}).measure[1])).toBeGreaterThan(12);
    for (const neighbours of [4, 10, 30]) expect(judge("crumbs", { neighbours }).repaired).toBe(true);
  });

  test("with no minimal distance the clumps are packed tight, with a larger one the points get room", () => {
    expect(judge("piled", { minDist: 0.2 }).repaired).toBe(false);
    for (const minDist of [0.4, 0.6, 0.95]) expect(judge("piled", { minDist }).repaired).toBe(true);
  });

  test("the groups of a chain are out of order with few neighbours, in order with many", () => {
    expect(judge("order", { neighbours: 40 }).repaired).toBe(false);
    for (const neighbours of [60, 80, 120]) expect(judge("order", { neighbours }).repaired).toBe(true);
    // Twelve maps are laid out here.
  }, 30_000);
});
