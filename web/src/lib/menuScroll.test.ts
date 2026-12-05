import { describe, expect, test } from "vitest";
import { scrollFor } from "./menuScroll";

const view = { scrollTop: 400, height: 800 };
const item = (top: number) => ({ top, height: 26 });

describe("keeping the open page in sight in the menu", () => {
  test("a line already in sight leaves the menu where it is", () => {
    expect(scrollFor(item(700), view, 34)).toBeNull();
    expect(scrollFor(item(434), view, 34)).toBeNull();
  });

  test("a line further down or further up is brought to the middle", () => {
    expect(scrollFor(item(1500), view, 34)).toBe(1100);
    expect(scrollFor(item(1190), view, 34)).toBe(790);
    expect(scrollFor(item(500 - 120), view, 34)).toBe(0);
  });

  test("a line hidden behind the stuck title of its theme is brought out", () => {
    expect(scrollFor(item(410), view, 34)).toBe(10);
  });

  test("the menu never scrolls above its top", () => {
    expect(scrollFor(item(40), view, 0)).toBe(0);
  });
});
