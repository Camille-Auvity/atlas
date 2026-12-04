// @vitest-environment node
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/index.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

test("on a phone, the fiche header gives back the column of the hidden territory mark", () => {
  const phone = css.slice(css.indexOf("@container main (max-width: 560px)"));
  const block = phone.slice(0, phone.indexOf("\n}"));
  expect(block).toMatch(/\.territory-mark \{ display: none; \}/);
  expect(block).toMatch(/\.fiche-head\.compact \{ grid-template-columns: minmax\(0, 1fr\); \}/);
});
