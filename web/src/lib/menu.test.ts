import { describe, expect, test } from "vitest";
import { FICHES, THEMES } from "./catalog";
import { MENU, themeOf } from "./menu";

describe("the menu's entries", () => {
  test("each theme lists the fiches that can be opened, in the order of the catalogue", () => {
    expect(MENU.map((m) => m.theme)).toEqual(THEMES);
    for (const { theme, fiches } of MENU) {
      const expected = FICHES.flatMap((f) => (f.theme === theme && f.status !== "bientot" ? [f.to] : []));
      expect(fiches.map((f) => f.to), theme).toEqual(expected);
    }
  });

  test("a page belongs to the theme that lists it, and an unknown page to none", () => {
    expect(themeOf("/lasso")).toBe("Pénalisation");
    expect(themeOf("/")).toBeUndefined();
    expect(themeOf("/inexistant")).toBeUndefined();
  });
});
