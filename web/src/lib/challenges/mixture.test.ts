import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { floorName, FLOORS, MIXTURE_CHALLENGES, STARTS, type MixtureKnobs } from "./mixture";

const [start, many, collapse] = MIXTURE_CHALLENGES;
const judge = (c: typeof start, change: Partial<MixtureKnobs> = {}) => c.judge({ ...c.broken, ...change });

describe("the challenges of the mixtures", () => {
  test("all three start broken, the first one open", () => {
    for (const c of MIXTURE_CHALLENGES) expect(judge(c).repaired).toBe(false);
    expect(untouched(MIXTURE_CHALLENGES).open).toBe("start");
    expect(MIXTURE_CHALLENGES.map((c) => c.id)).toEqual(["start", "many", "collapse"]);
  });

  test("an unlucky start: one start stays stuck, a few more reach the best fit", () => {
    expect(judge(start).status).toMatch(/un seul départ/);
    expect(start.story()).toMatch(/Deux composantes se sont partagé un même groupe/);
    expect(judge(start, { starts: STARTS[0] }).repaired).toBe(false);
    for (const starts of STARTS.slice(1)) expect(judge(start, { starts }).repaired).toBe(true);
    expect(judge(start, { starts: 10 }).status).toMatch(/^Réparé : parmi 10 départs/);
    expect(judge(start, { starts: 10 }).measure[0]).toBe("Log-vraisemblance");
  });

  test("too many components: only the number BIC likes repairs it, in either direction", () => {
    expect(judge(many).status).toMatch(/chaque composante en plus coûte 5 paramètres/);
    expect(judge(many, { k: 3 }).repaired).toBe(true);
    for (const k of [1, 2, 4, 5, 6, 7, 8]) expect(judge(many, { k }).repaired).toBe(false);
    expect(judge(many, { k: 2 }).status).toMatch(/deux groupes sont fondus en un/);
    expect(many.story()).toMatch(/Avec 7 composantes, la log-vraisemblance est de .* au-dessus des/);
  });

  test("a collapsing component: a floor of a thousandth repairs it, too low or too high does not", () => {
    expect(judge(collapse).measure).toEqual(["Composantes sur un seul point", "1"]);
    expect(judge(collapse).status).toMatch(/trop bas pour la retenir/);
    expect(judge(collapse, { floor: FLOORS[1] }).repaired).toBe(false);
    expect(judge(collapse, { floor: FLOORS[2] }).repaired).toBe(true);
    expect(judge(collapse, { floor: FLOORS[3] }).repaired).toBe(false);
    expect(judge(collapse, { floor: FLOORS[3] }).status).toMatch(/se fondent/);
    expect(collapse.story()).toMatch(/une composante est partie sur l’observation isolée/i);
  });

  test("floors are written as one writes them", () => {
    expect(FLOORS.map(floorName)).toEqual(["0,000001", "0,0001", "0,001", "0,01"]);
  });

  test("every judgement shows a measure, three figures and a story", () => {
    for (const c of MIXTURE_CHALLENGES) {
      expect(judge(c).figures).toHaveLength(3);
      expect(c.story()).not.toBe("");
    }
  });
});
