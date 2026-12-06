import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { bestLine, SLOPE_RANGE, snapped, START_RANGE, trainHomes, view } from "../demos/model";
import { MODEL_CHALLENGES, type ModelKnobs } from "./model";

const [hand, worse, far] = MODEL_CHALLENGES;
const judge = (c: typeof hand, change: Partial<ModelKnobs> = {}) => c.judge({ ...c.broken, ...change });

describe("the challenges of the model", () => {
  test("all three start broken, the first one open", () => {
    for (const c of MODEL_CHALLENGES) expect(judge(c).repaired).toBe(false);
    expect(untouched(MODEL_CHALLENGES).open).toBe("hand");
    expect(MODEL_CHALLENGES.map((c) => c.id)).toEqual(["hand", "worse", "far"]);
  });

  test("two knobs: the best setting repairs it, one knob corrected alone does not", () => {
    const best = snapped(bestLine(view(trainHomes())));
    expect(judge(hand, best).repaired).toBe(true);
    expect(judge(hand, { slope: best.slope }).repaired).toBe(false);
    expect(judge(hand, { start: best.start }).repaired).toBe(false);
    expect(judge(hand).status).toMatch(/^Pas encore : avec une pente de 12,0 € par m² et un départ de 300 €/);
    expect(hand.story()).toMatch(/^Réglée à la main, la droite \(une pente de 12,0 € par m² et un départ de 300 €\)/);
  });

  test("two knobs: a steeper line with a lower start keeps the fit, so the range of sliders holds a way in", () => {
    const best = bestLine(view(trainHomes()));
    const meanX = view(trainHomes()).reduce((s, p) => s + p.x, 0) / 14;
    const wanted = { slope: Math.round((best.slope + 0.4) * 10) / 10 };
    const start = Math.round((best.start - 0.4 * meanX) / START_RANGE.step) * START_RANGE.step;
    expect(judge(hand, { ...wanted, start }).repaired).toBe(true);
    expect(wanted.slope).toBeLessThan(SLOPE_RANGE.max);
  });

  test("a hand-set line is reachable by sliders: some setting on the sliders repairs it, and the status says so", () => {
    let repairs = 0;
    for (let a = SLOPE_RANGE.min; a <= SLOPE_RANGE.max; a += SLOPE_RANGE.step) {
      for (let b = START_RANGE.min; b <= START_RANGE.max; b += START_RANGE.step) if (judge(hand, { slope: a, start: b }).repaired) repairs++;
    }
    expect(repairs).toBeGreaterThan(10);
    expect(repairs).toBeLessThan(200);
  });

  test("worse than nothing: the street number leaves it broken whatever the knobs, the surface repairs it", () => {
    for (const degree of [0, 1, 2, 7] as const) expect(judge(worse, { input: "street", degree }).repaired).toBe(false);
    for (const degree of [1, 2, 7] as const) expect(judge(worse, { input: "size", degree }).repaired).toBe(true);
    expect(judge(worse, { input: "size", degree: 0 }).repaired).toBe(false);
    expect(worse.story()).toMatch(/Une courbe à huit boutons, qui regarde le numéro de la rue/);
    expect(judge(worse).status).toMatch(/Pas encore : le numéro de la rue ne dit rien du loyer/);
    expect(judge(worse, { input: "size", degree: 0 }).status).toMatch(/une constante est la réponse la plus simple elle-même/);
    expect(judge(worse, { input: "size", degree: 1 }).status).toMatch(/^Réparé : en regardant la surface/);
  });

  test("worse than nothing: the broken start looks better than the simplest answer on the flats seen and worse on new ones", () => {
    const j = judge(worse);
    expect(j.figures[2][0]).toBe("Erreur sur les logements vus");
    expect(j.measure[0]).toBe("Erreur sur des logements nouveaux");
    expect(j.figures[1][1]).toMatch(/^2\d\d %$/);
  });

  test("far: the broken start gives an absurd rent, a line or parabola inside the surfaces seen gives a fair one", () => {
    expect(judge(far).measure[1]).toBe("plus de 10 000 €");
    expect(judge(far).figures[1][1]).toBe("plus de 1000 %");
    expect(judge(far, { degree: 1, size: 60 }).repaired).toBe(true);
    expect(judge(far, { degree: 2, size: 60 }).repaired).toBe(true);
    expect(far.story()).toMatch(/^À 160 m², la courbe à huit boutons annonce plus de 10 000 € par mois/);
  });

  test("far: staying far away fails even for a line or parabola, and a constant is only right near the middle", () => {
    expect(judge(far, { degree: 1, size: 200 }).repaired).toBe(false);
    expect(judge(far, { degree: 2, size: 200 }).repaired).toBe(false);
    expect(judge(far, { degree: 0, size: 30 }).repaired).toBe(false);
    expect(judge(far, { degree: 0, size: 30 }).status).toMatch(/elle répond la même chose à toutes les surfaces/);
    expect(judge(far, { degree: 0, size: 60 }).repaired).toBe(true);
    expect(judge(far, { degree: 1, size: 200 }).status).toMatch(/hors des surfaces vues \(25 à 95 m²\)/);
  });

  test("far: a rent that is right just beyond the surfaces seen is said to be luck", () => {
    const j = judge(far, { degree: 1, size: 100 });
    expect(j.repaired).toBe(true);
    expect(j.status).toMatch(/sort déjà des surfaces vues/);
  });
});
