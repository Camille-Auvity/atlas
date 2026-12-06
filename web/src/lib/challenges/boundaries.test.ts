import { describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { CURVES, MODELS } from "../demos/boundaries";
import { BOUNDARY_CHALLENGES, type BoundaryKnobs } from "./boundaries";

const [curve, stairs, unseen] = BOUNDARY_CHALLENGES;
const judge = (c: typeof curve, change: Partial<BoundaryKnobs> = {}) => c.judge({ ...c.broken, ...change });
const text = (v: string) => v.replace(/\s/g, " ");

describe("the challenges of the boundaries", () => {
  test("all three start broken", () => {
    for (const c of BOUNDARY_CHALLENGES) expect(judge(c).repaired).toBe(false);
    expect(untouched(BOUNDARY_CHALLENGES).open).toBe("curve");
  });

  test("a straight line before a disk: only the squares close the boundary", () => {
    expect(text(curve.story())).toBe("Les défauts forment un disque. La régression logistique n’en prévoit aucun : elle se trompe sur 35,1 % des 2 000 clients de test, c’est-à-dire sur tous les défauts, quand la vraie règle ne se trompe que sur 11,6 %.");
    for (const columns of CURVES) expect(judge(curve, { columns }).repaired).toBe(columns === "squares");
    expect(judge(curve, { columns: "product" }).status).toMatch(/toujours aucun défaut/);
    expect(judge(curve, { columns: "squares" }).status).toMatch(/^Réparé : avec les carrés/);
    expect(judge(curve, { columns: "squares" }).figures).toContainEqual(["Coefficients ajustés", "5"]);
  });

  test("a staircase on a diagonal: no depth repairs it, turning the columns does", () => {
    expect(text(stairs.story())).toBe("Les défauts sont au-dessus de la diagonale x₂ = x₁. Un arbre de profondeur 4 y découpe des marches et se trompe sur 13,9 % des 2 000 clients de test, quand la vraie règle ne se trompe que sur 5,3 %.");
    for (let depth = 1; depth <= 8; depth++) {
      expect(judge(stairs, { depth }).repaired).toBe(false);
      expect(judge(stairs, { depth, axes: "turned" }).repaired).toBe(true);
    }
    expect(judge(stairs, { depth: 1 }).status).toMatch(/à 1 question au plus/);
    expect(judge(stairs, { depth: 4 }).status).toMatch(/à 4 questions de suite au plus/);
  });

  test("a zone never seen: without a client from there, no model repairs it", () => {
    expect(text(unseen.story())).toBe("Aucun client d’entraînement au-delà de x₁ = 0,65. La régression logistique y annonce 99,9 % de risque pour un client à x₁ = 0,9, dont le risque réel est de 6,0 % : au-delà de 0,65, elle se trompe sur 94,1 % des clients de test.");
    for (const model of MODELS) {
      const alone = judge(unseen, { model });
      expect(alone.repaired).toBe(false);
      expect(alone.status).toMatch(/sans aucun client de là-bas/);
    }
  });

  test("with clients from there, a model that can follow the turn repairs it", () => {
    expect(judge(unseen, { model: "tree", collected: 30 }).repaired).toBe(true);
    expect(judge(unseen, { model: "net", collected: 10 }).repaired).toBe(true);
    expect(judge(unseen, { model: "knn", collected: 10 }).status).toMatch(/reste mal jugée/);
    expect(judge(unseen, { model: "line", collected: 30 }).status).toMatch(/ne peut pas monter puis redescendre/);
    const flat = judge(unseen, { model: "line", collected: 100 }).status;
    expect(flat).toMatch(/répond « remboursé » partout.*49,7/);
    expect(flat).not.toMatch(/retournée/);
    for (const collected of [10, 30, 100]) expect(judge(unseen, { model: "line", collected }).repaired).toBe(false);
  });

  test("a repair says what the old zone costs, before and after", () => {
    expect(text(judge(unseen, { model: "knn", collected: 100 }).status)).toMatch(/^Réparé : .*19,9 % des clients, contre 17,0 % sans eux\./);
    expect(text(judge(unseen, { model: "tree", collected: 30 }).status)).toMatch(/17,2 % des clients, contre 17,2 % sans eux\./);
  });

  test("a model that announces no probability says so", () => {
    expect(judge(unseen, { model: "kernel" }).figures).toContainEqual(["Risque annoncé au client à x₁ = 0,9", "pas de probabilité"]);
  });
});
