import { describe, expect, test } from "vitest";
import type { Challenge } from "../challenge";
import { rebuildGap } from "../demos/autoencoder";
import { tiny } from "../format";
import { ANOMALIES, AUTO_CHALLENGES, autoRun } from "./autoencoder";

const judged = <K>(list: readonly Challenge<K>[], id: string, change: Partial<K> = {}) => {
  const challenge = list.find((c) => c.id === id)!;
  return challenge.judge({ ...challenge.broken, ...change });
};

describe("autoencoder challenges", () => {
  test("every challenge starts broken, with a story and a status that end properly", () => {
    for (const challenge of AUTO_CHALLENGES) {
      const verdict = challenge.judge(challenge.broken);
      expect(verdict.repaired, challenge.id).toBe(false);
      expect(verdict.status, challenge.id).toMatch(/^Pas encore : .*\.$/);
      expect(challenge.story(), challenge.id).toMatch(/\.$/);
    }
  });
  test("bent data needs activation functions", () => {
    expect(judged(AUTO_CHALLENGES, "straight", { bend: true }).repaired).toBe(true);
  });
  test("a handful of points is learned by heart; enough of them are not", () => {
    expect(judged(AUTO_CHALLENGES, "memorize", { points: 20 }).repaired).toBe(false);
    expect(judged(AUTO_CHALLENGES, "memorize", { points: 80 }).repaired).toBe(true);
    expect(judged(AUTO_CHALLENGES, "memorize", { points: 160 }).repaired).toBe(true);
  });
  test("a bottleneck as wide as the input rebuilds the anomalies too; a narrow one gives them away", () => {
    expect(judged(AUTO_CHALLENGES, "wide", { code: 2 }).measure[1]).toBe(`0 sur ${ANOMALIES.length}`);
    expect(judged(AUTO_CHALLENGES, "wide", { code: 1 }).repaired).toBe(true);
  });
  test("a training error too small to show is said in words, not in powers of ten", () => {
    const memorize = AUTO_CHALLENGES.find((c) => c.id === "memorize")!;
    const verdict = memorize.judge(memorize.broken);
    expect([memorize.story(), ...verdict.figures.map((f) => String(f[1]))].join(" ")).not.toMatch(/\de-\d/);
    // How small that error gets depends on the last digit of the engine's arithmetic: the story says what was measured.
    const { net, train } = autoRun("memorize", memorize.broken);
    expect(memorize.story()).toContain(`l’erreur tombe à ${tiny(rebuildGap(net, train))} sur ces points`);
    expect(tiny(0.00005)).toBe("moins de 0,001");
  });
  test("each challenge draws the points and the network it judges, trained once", () => {
    const [straight, memorize] = AUTO_CHALLENGES;
    expect(autoRun("memorize", { ...memorize.broken, points: 12 }).train).toHaveLength(12);
    expect(autoRun("straight", straight.broken)).toBe(autoRun("straight", straight.broken));
  });
});
