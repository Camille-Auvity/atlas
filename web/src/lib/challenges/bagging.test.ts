import { expect, test } from "vitest";
import { untouched } from "../challenge";
import { BAG_CHALLENGES, BIAS_COUNTS, type BagKnobs } from "./bagging";

const of = (id: string) => BAG_CHALLENGES.find((c) => c.id === id)!;
const judged = (id: string, change: Partial<BagKnobs> = {}) => of(id).judge({ ...of(id).broken, ...change });

test("three broken ways of averaging, none repaired on arrival", () => {
  expect(BAG_CHALLENGES.map((c) => c.id)).toEqual(["copies", "bias", "memory"]);
  for (const c of BAG_CHALLENGES) {
    expect(c.judge(c.broken).repaired, c.id).toBe(false);
    expect(c.judge(c.broken).status).toMatch(/^Pas encore/);
  }
  expect(Object.keys(untouched(BAG_CHALLENGES).knobs)).toHaveLength(3);
});

test("copies of one tree are repaired by drawing with replacement, or half the points", () => {
  expect(judged("copies").status).toMatch(/un seul arbre, répété/);
  expect(Object.fromEntries(judged("copies").figures)["Arbres différents"]).toBe("1 sur 100");
  expect(judged("copies", { replace: true }).repaired).toBe(true);
  expect(judged("copies", { share: 0.5 }).repaired).toBe(true);
  expect(judged("copies", { replace: true, share: 0.5 }).repaired).toBe(true);
  // Half the points without replacement is another way, and the verdict says why it works.
  expect(judged("copies", { share: 0.5 }).status).toMatch(/sur la moitié des points, chaque arbre voit un échantillon différent/);
  expect(of("copies").story()).toMatch(/Les 100 arbres sont identiques/);
});

test("averaging cannot mend a model that is too stiff: only the deep tree has little bias", () => {
  expect(judged("bias").status).toMatch(/droite/);
  expect(judged("bias").measure).toEqual(["Biais², sur 200 échantillons", "0,113"]);
  // The verdict rests on the bias over many samples, so no count of models changes it.
  for (const trees of BIAS_COUNTS) {
    expect(judged("bias", { base: "line", trees }).repaired, `line ${trees}`).toBe(false);
    expect(judged("bias", { base: "stump", trees }).repaired, `stump ${trees}`).toBe(false);
    expect(judged("bias", { base: "deep", trees }).repaired, `deep ${trees}`).toBe(true);
  }
  expect(of("bias").story()).toMatch(/le biais² vaut 0,113, contre 0,112 avec une seule droite : moyenner n’y change rien/);
}, 60000);

test("a series with a memory is repaired by drawing blocks of months", () => {
  expect(judged("memory").repaired).toBe(false);
  expect(judged("memory", { block: 3 }).repaired).toBe(false);
  expect(judged("memory", { block: 6 }).repaired).toBe(true);
  expect(judged("memory", { block: 12 }).repaired).toBe(true);
  expect(judged("memory", { block: 24 }).repaired).toBe(true);
  expect(judged("memory").measure).toEqual(["Écart-type annoncé par le bootstrap", "0,067"]);
  expect(of("memory").story()).toContain("0,153");
});
