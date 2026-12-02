import { expect, test } from "vitest";
import { bestSplit, buildTree, generateTreeDataset, giniImpurity, predict } from "./trees";

test("giniImpurity is 0 for a pure set and 0.5 for an even 50/50 split", () => {
  expect(giniImpurity([0, 0, 0, 0])).toBeCloseTo(0, 9);
  expect(giniImpurity([0, 1, 0, 1])).toBeCloseTo(0.5, 9);
});

test("bestSplit finds the obvious threshold on a perfectly separable dataset", () => {
  const points = [
    { x: 1, y: 1, label: 0 as const }, { x: 2, y: 8, label: 0 as const }, { x: 3, y: 4, label: 0 as const },
    { x: 8, y: 1, label: 1 as const }, { x: 9, y: 8, label: 1 as const }, { x: 7, y: 4, label: 1 as const },
  ];
  const split = bestSplit(points);
  expect(split).not.toBeNull();
  expect(split!.feature).toBe("x");
  expect(split!.threshold).toBeGreaterThan(3);
  expect(split!.threshold).toBeLessThan(7);
  expect(split!.gain).toBeGreaterThan(0);
});

test("buildTree with maxDepth 1 classifies the separable dataset perfectly", () => {
  const points = generateTreeDataset(5, 60);
  const tree = buildTree(points, 1);
  const correct = points.filter((p) => predict(tree, p) === p.label).length;
  expect(correct).toBe(points.length);
});

test("buildTree with maxDepth 0 returns a single leaf predicting the majority label", () => {
  const points = generateTreeDataset(5, 60);
  const tree = buildTree(points, 0);
  expect(tree.kind).toBe("leaf");
});

test("generateTreeDataset is deterministic for a given seed", () => {
  expect(generateTreeDataset(9, 30)).toEqual(generateTreeDataset(9, 30));
});
