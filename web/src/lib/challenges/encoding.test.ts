import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { HANDLINGS, ORDERS, SCHEMES, TARGET_SCHEMES } from "../demos/encoding";
import { ENCODING_CHALLENGES, type EncodingKnobs } from "./encoding";

const [order, stranger, leak] = ENCODING_CHALLENGES;
const judge = (c: typeof order, change: Partial<EncodingKnobs> = {}) => c.judge({ ...c.broken, ...change });

describe("the challenges of the encoding", () => {
  test("all three start broken, the first one open", () => {
    for (const c of ENCODING_CHALLENGES) expect(judge(c).repaired).toBe(false);
    expect(untouched(ENCODING_CHALLENGES).open).toBe("order");
    expect(ENCODING_CHALLENGES.map((c) => c.id)).toEqual(["order", "stranger", "leak"]);
  });

  test("an invented order: one column per neighbourhood repairs it, codes in alphabetical or random order do not", () => {
    for (const scheme of ["onehot", "drop", "trap"] as const) expect(judge(order, { scheme }).repaired).toBe(true);
    for (const o of ["alphabetical", "shuffled"] as const) expect(judge(order, { scheme: "codes", order: o }).repaired).toBe(false);
    expect(judge(order).status).toMatch(/ne peut pas suivre des prix qui montent et descendent/);
    expect(order.story()).toMatch(/^Les quartiers sont numérotés de 0 à 5, dans l’ordre alphabétique/);
  });

  test("codes ranked by price repair it, and the status says that the order came from the prices", () => {
    const j = judge(order, { scheme: "codes", order: "price" });
    expect(j.repaired).toBe(true);
    expect(j.status).toMatch(/choisi d’après le prix à prédire/);
  });

  test("a stranger: only the shared mean is a defensible answer", () => {
    expect(stranger.story()).toMatch(/Aucune vente d’entraînement à « Université »/);
    for (const handling of HANDLINGS) expect(judge(stranger, { handling }).repaired).toBe(handling === "overall");
    expect(judge(stranger, { handling: "zeros" }).status).toMatch(/un prix de zéro/);
    expect(judge(stranger, { handling: "reference" }).status).toMatch(/quartier de référence/);
  });

  test("a mean with the sale inside: the folds repair it, and so does a strong enough pull toward the overall mean", () => {
    expect(judge(leak, { target: "naive" }).repaired).toBe(false);
    expect(judge(leak, { target: "folds" }).repaired).toBe(true);
    expect(judge(leak, { target: "smooth", pull: 8 }).repaired).toBe(true);
    expect(judge(leak, { target: "smooth", pull: 8 }).status).toMatch(/Il reste un trou entre l’entraînement/);
    expect(judge(leak, { target: "smooth", pull: 1 }).repaired).toBe(false);
    expect(judge(leak, { target: "smooth", pull: 0 }).repaired).toBe(false);
    expect(judge(leak, { target: "naive" }).status).toMatch(/contient le prix de la vente qu’elle décrit/);
    expect(leak.story()).toMatch(/vente comprise/);
  });

  test("every judgement shows its measure and three figures", () => {
    for (const c of ENCODING_CHALLENGES) {
      for (const scheme of SCHEMES) for (const o of ORDERS) for (const target of TARGET_SCHEMES) {
        const j = judge(c, { scheme, order: o, target });
        expect(j.figures).toHaveLength(3);
        expect(j.measure[1]).not.toBe("");
      }
    }
  });
});
