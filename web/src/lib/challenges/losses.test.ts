import { describe, expect, test } from "vitest";
import { boundaryRun, LOSS_CHALLENGES, lineRun, OPENING, OTHERS, stepsRun, STEPS, THRESHOLDS } from "./losses";

const find = (id: string) => LOSS_CHALLENGES.find((c) => c.id === id)!;
const repaired = (id: string, change: object = {}) => find(id).judge({ ...find(id).broken, ...change }).repaired;

describe("the lone point of the first part", () => {
  test("it opens with three lines that differ", () => {
    const { lines } = lineRun(OPENING.point, OPENING.delta);
    expect(lines.squared.b).toBeLessThan(lines.huber.b - 0.1);
    expect(lines.huber.b).toBeLessThan(lines.absolute.b);
  });

  test("without it, the others rise at 0.79", () => {
    expect(OTHERS).toHaveLength(11);
    expect(lineRun(OPENING.point, OPENING.delta).others.b).toBeCloseTo(0.79, 2);
  });

  test("brought among the others, it no longer parts the lines", () => {
    const { shift } = lineRun({ x: 0.85, y: 0.8 }, 0.2);
    for (const gap of Object.values(shift)) expect(gap).toBeLessThan(0.05);
  });
});

describe("the three broken losses", () => {
  test("every challenge starts broken", () => {
    expect(LOSS_CHALLENGES.map((c) => c.id)).toEqual(["lone", "far", "stuck"]);
    for (const c of LOSS_CHALLENGES) expect(c.judge(c.broken).repaired, c.id).toBe(false);
  });

  test("one point carries the line away: a loss that grows less fast brings it back", () => {
    expect(repaired("lone", { line: "absolute" })).toBe(true);
    for (const delta of THRESHOLDS) expect(repaired("lone", { line: "huber", delta }), String(delta)).toBe(delta <= 0.2);
    expect(find("lone").story()).toContain("pente de 0,10 au lieu de 0,79");
  });

  test("points already well classed pull the squared boundary, and the absolute one further", () => {
    expect(boundaryRun("squared", false).wrong).toHaveLength(2);
    expect(boundaryRun("squared", true).wrong).toHaveLength(4);
    expect(boundaryRun("squared", true).threshold).toBeGreaterThan(boundaryRun("squared", false).threshold + 0.2);
    expect(boundaryRun("absolute", true).wrong.length).toBeGreaterThan(4);
    expect(repaired("far", { boundary: "absolute" })).toBe(false);
    expect(repaired("far", { boundary: "logistic" })).toBe(true);
    expect(repaired("far", { boundary: "hinge" })).toBe(true);
    expect(find("far").story()).toMatch(/de 2 sur 20 à 4 sur 30/);
  });

  test("sure and wrong: the squared error barely moves, whatever the step; the cross-entropy needs only a fair one", () => {
    for (const rate of [0.25, 0.5, 1, 2, 5, 10]) expect(repaired("stuck", { learn: "squared", rate }), String(rate)).toBe(false);
    expect(repaired("stuck", { learn: "cross", rate: 0.25 })).toBe(false);
    expect(repaired("stuck", { learn: "cross", rate: 0.5 })).toBe(true);
    expect(stepsRun("cross", 0.5).path).toHaveLength(STEPS + 1);
    expect(stepsRun("cross", 0.5).crossed).toBeLessThanOrEqual(STEPS);
    expect(stepsRun("squared", 1).crossed).toBeNull();
    expect(find("stuck").story()).toContain("0,091 %");
  });

  test("well classed is said so, never in words that can be read as the wrong side", () => {
    const far = find("far");
    const said = [far.story(), far.goal, far.judge({ ...far.broken, boundary: "hinge" }).status].join(" ");
    expect(said).toMatch(/bien classés/);
    expect(said).not.toMatch(/loin du bon côté/);
  });

  test("the cross-entropy slope is not said to stay near one: wrong by little, it is only above a half", () => {
    expect(find("stuck").judge({ ...find("stuck").broken, learn: "cross" }).status).toMatch(/au moins 0,5/);
  });

  test("each verdict says why, for the setting chosen", () => {
    const status = (id: string, change: object) => find(id).judge({ ...find(id).broken, ...change }).status;
    expect(status("lone", { line: "huber", delta: 1 })).toMatch(/seuil/);
    expect(status("far", { boundary: "absolute" })).toMatch(/valeur absolue/);
    expect(status("stuck", { learn: "cross", rate: 0.25 })).toMatch(/pas est trop petit/);
  });
});
