import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { BASELINE, methods } from "../demos/scaling";
import { EXTREME, SCALING_CHALLENGES, TARGET, type ScalingKnobs } from "./scaling";

const plain = (text: string) => text.replace(/\s/g, " ");
const one = (id: string) => SCALING_CHALLENGES.find((c) => c.id === id)!;
const judge = (id: string, change: Partial<ScalingKnobs> = {}) => {
  const c = one(id);
  return c.judge({ ...c.broken, ...change });
};

test("no status or story piles one colon on another", () => {
  const knobs: Partial<ScalingKnobs>[] = [{}, { writing: "zscore" }, { writing: "raw" }, { writing: "clipped" }, { unit: 1 }, { standard: true }, { source: "both" }, { source: "train" }];
  for (const c of SCALING_CHALLENGES) for (const change of knobs) {
    const { status } = c.judge({ ...c.broken, ...change });
    expect(status.split(" : ").length, status).toBeLessThanOrEqual(2);
  }
});

test("every challenge starts broken", () => {
  expect(SCALING_CHALLENGES.map((c) => c.id)).toEqual(["far", "unit", "batch"]);
  const state = untouched(SCALING_CHALLENGES);
  for (const c of SCALING_CHALLENGES) expect(c.judge(state.knobs[c.id]).repaired, c.id).toBe(false);
});

describe("one client far from all the others", () => {
  test("min-max squashes the incomes, and the neighbours err", () => {
    expect([EXTREME, TARGET]).toEqual([10_000_000, 0.19]);
    expect(plain(one("far").story())).toMatch(/10 000 000 €.*22,5 %/);
    expect(one("far").goal).toBe("Faites revenir l’erreur des plus proches voisins sous 19 %, en gardant ce client dans les données.");
    expect(judge("far").measure).toEqual(["Erreur des 15 plus proches voisins", "22,5 %"]);
  });

  test("only clipping repairs it; standardising alone does not", () => {
    expect(judge("far", { writing: "zscore" }).repaired).toBe(false);
    expect(judge("far", { writing: "zscore" }).status).toMatch(/^Pas encore : .*écart-type/);
    expect(judge("far", { writing: "raw" }).status).toMatch(/^Pas encore : .*en euros/);
    const done = judge("far", { writing: "clipped" });
    expect(done.repaired).toBe(true);
    expect(done.measure[1]).toBe("16,9 %");
    expect(done.status).toMatch(/^Réparé : .*99 %.*au-delà, tous les revenus se lisent pareil/);
  });
});

describe("a penalty that depends on the unit", () => {
  test("in millions of euros the ridge regression finds no default at all", () => {
    expect(plain(one("unit").story())).toMatch(/millions d’euros.*28,3 %.*aucun défaut.*16,2 %/);
    expect(judge("unit").measure).toEqual(["Erreur de la régression ridge", "28,3 %"]);
    expect(methods(1_000_000, false).errors.ridge).toBe(BASELINE);
    expect(judge("unit").figures.slice(1)).toEqual([["Points de risque pour 10 000 € de revenu en plus", "−0,1"], ["Points de risque pour 10 points d’endettement en plus", "+5,2"]]);
  });

  test("only standardising repairs it: another unit is not enough", () => {
    for (const unit of [1, 1000, 1_000_000] as const) {
      expect(judge("unit", { unit }).repaired, String(unit)).toBe(false);
      const done = judge("unit", { unit, standard: true });
      expect(done.repaired).toBe(true);
      expect(done.measure[1]).toBe("16,4 %");
    }
    expect(judge("unit", { unit: 1 }).status).toMatch(/^Pas encore : .*l’endettement/);
    expect(judge("unit").status).toMatch(/^Pas encore : .*le revenu/);
  });
});

describe("new clients measured by their own yardstick", () => {
  test("announces far too few defaults", () => {
    expect(plain(one("batch").story())).toMatch(/500 nouveaux clients.*On les écrit avec leur propre moyenne.*27,6 %.*53,8 %/);
    expect(judge("batch").measure).toEqual(["Défauts annoncés pour le lot", "27,6 %"]);
  });

  test("only the numbers of the training rows repair it", () => {
    const mixed = judge("batch", { source: "both" });
    expect(mixed.repaired).toBe(false);
    expect(mixed.status).toMatch(/^Pas encore : .*35,8 %/);
    const done = judge("batch", { source: "train" });
    expect(done.repaired).toBe(true);
    expect(done.measure[1]).toBe("55,0 %");
  });
});
