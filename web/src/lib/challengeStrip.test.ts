// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/index.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// A repaired challenge carries words for screen readers, placed out of the flow.
// Without a positioned ancestor they escape the strip that scrolls on a phone,
// and the whole page becomes wider than the screen.
test("the words hidden in a challenge button stay inside the scrolling strip", () => {
  expect(css).toMatch(/\.sr-only \{ position: absolute;/);
  expect(css).toMatch(/\.challenges button \{[^}]*position: relative;/);
});
