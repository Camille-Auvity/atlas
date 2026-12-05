import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { beforeAll, describe, expect, test } from "vitest";
import { untouched } from "../challenge";
import { readDigits, type DigitReading } from "../demos/confusion";
import { parseDigits } from "../demos/digits";
import { confusionChallenges, THRESHOLD_A, type ConfusionChallenge, type ConfusionKnobs } from "./confusion";

let digits: DigitReading;
let challenges: ConfusionChallenge[];
beforeAll(() => {
  digits = readDigits(parseDigits(gunzipSync(readFileSync("public/data/mnist.bin"))));
  challenges = confusionChallenges(digits);
}, 30000);

/** Thousands are set apart by a narrow space, read here as a plain one. */
const plain = (text: string) => text.replace(/\s/g, " ");
const one = (id: string) => challenges.find((c) => c.id === id)!;
const judge = (id: string, change: Partial<ConfusionKnobs> = {}) => {
  const c = one(id);
  return c.judge({ ...c.broken, ...change });
};
const figure = (id: string, label: string, change: Partial<ConfusionKnobs> = {}) => judge(id, change).figures.find(([name]) => name === label)![1];

test("every challenge starts broken", () => {
  expect(challenges.map((c) => c.id)).toEqual(["order", "darkest", "shared"]);
  const state = untouched(challenges);
  for (const c of challenges) expect(c.judge(state.knobs[c.id]).repaired, c.id).toBe(false);
});

describe("the matrix read the wrong way round", () => {
  test("the report announces a recall of 95,2 %, with far more defaults than the test holds", () => {
    expect(plain(one("order").story())).toMatch(/\[\[6676, 333\], \[1304, 687\]\].*1 991.*95,2 %/);
    expect(judge("order").measure).toEqual(["Rappel selon cette lecture", "95,2 %"]);
    expect(plain(figure("order", "Défauts selon cette lecture"))).toBe("7 009");
    expect(plain(judge("order").status)).toBe("Pas encore : cette lecture compte 7 009 défauts, alors que le test en contient 1 991. L’exactitude, 81,8 %, ne bouge pas d’une lecture à l’autre : elle ne signale rien.");
  });

  test("only the order of scikit-learn repairs it", () => {
    for (const layout of ["columns", "mirror"] as const) expect(judge("order", { layout }).repaired).toBe(false);
    const done = judge("order", { layout: "sklearn" });
    expect(done.repaired).toBe(true);
    expect(done.measure[1]).toBe("34,5 %");
    expect(done.status).toMatch(/^Réparé : .*la classe 0 d’abord/);
  });
});

describe("the darkest cell", () => {
  test("with ten times as many 7s the counts point at the 7, though the 8 runs the greater risk", () => {
    expect(one("darkest").story()).toMatch(/les 7 sont 10 fois plus nombreux.*7 pris pour un 1.*50 images.*5,0 %/);
    expect(judge("darkest").measure).toEqual(["Case la plus foncée, écrit → répondu", "7 → 1"]);
    expect(figure("darkest", "Part des 7")).toBe("5,0 %");
    expect(judge("darkest").status).toMatch(/^Pas encore : le plus grand nombre vient du chiffre le plus présent : 50 images, mais seulement 5,0 % des 7\./);
    expect(judge("darkest", { view: "column" }).status).toMatch(/^Pas encore : la part de la colonne dit d’où viennent les réponses 2/);
  });

  test("the share of the line repairs it whatever the test holds", () => {
    for (const times of [1, 3, 10]) {
      const done = judge("darkest", { view: "row", times });
      expect(done.repaired).toBe(true);
      expect(done.measure[1]).toBe("8 → 3");
      expect(done.status).toMatch(/quelle que soit la composition du test/);
    }
  });

  test("a colour that falls right only because the 7s are few repairs nothing, whatever the number of 7s", () => {
    for (const view of ["count", "column"] as const) {
      for (let times = 1; times <= 10; times++) expect(judge("darkest", { view, times }).repaired, `${view} ${times}`).toBe(false);
    }
    expect(judge("darkest", { times: 2 }).status).toBe("Pas encore : avec ce nombre de 7, le nombre d’images désigne la même case que la part de la ligne, mais rien ne le garantit : ajoutez des 7 et la case se déplace.");
    expect(judge("darkest", { view: "column", times: 1 }).status).toMatch(/^Pas encore : avec ce nombre de 7, la part de la colonne désigne la même case/);
    expect(one("darkest").goal).toBe("Choisissez une couleur qui fasse toujours ressortir, parmi les erreurs, celle qu’une image risque le plus de subir (la plus grande part des images de son chiffre), quel que soit le nombre de 7 dans le test.");
  });

  test("while the digits are not there, it says so and repairs nothing", () => {
    const waiting = confusionChallenges(null).find((c) => c.id === "darkest")!;
    expect(waiting.story()).toBe("Les chiffres se chargent.");
    expect(waiting.judge({ ...waiting.broken, view: "row" })).toMatchObject({ repaired: false, measure: ["Case la plus foncée, écrit → répondu", "—"] });
  });
});

describe("one threshold for two groups", () => {
  test("starts with both groups refused above 0,30, and far more defaults of B getting through", () => {
    expect(THRESHOLD_A).toBe(0.3);
    expect(one("shared").story()).toMatch(/0,30.*57,9 %.*31,1 %/);
    expect(one("shared").goal).toBe("Faites que les deux groupes laissent passer à peu près la même part de leurs défauts, à 3 points près, en réglant le seuil du groupe B.");
    expect(judge("shared").measure).toEqual(["Écart de défauts manqués, en points", "26,7"]);
  });

  test("a lower threshold for B evens out the defaults missed, and the status says what stays unequal", () => {
    const done = judge("shared", { thresholdB: 0.17 });
    expect(done.repaired).toBe(true);
    expect(done.status).toBe("Réparé : les deux groupes laissent passer à peu près la même part de leurs défauts. Mais ils ne sont pas refusés dans la même proportion (39,9 % en A, 31,5 % en B), et un client au risque estimé de 24 % est accepté en A, refusé en B.");
    for (const thresholdB of [0.16, 0.18]) expect(judge("shared", { thresholdB }).repaired).toBe(true);
    for (const thresholdB of [0.15, 0.19, 0.3]) expect(judge("shared", { thresholdB }).repaired).toBe(false);
    expect(judge("shared", { thresholdB: 0.1 }).status).toMatch(/^Pas encore : le groupe B laisse maintenant passer moins de défauts que le groupe A : remontez/);
    expect(judge("shared", { thresholdB: 0.25 }).status).toMatch(/^Pas encore : le groupe B laisse encore passer plus de défauts.*baissez/);
  });
});
